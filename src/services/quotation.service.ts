import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { requirePermission } from "@/lib/rbac";
import { assertTransition, quotationMachine, WorkflowError } from "@/lib/workflow";
import { calcQuote, type Discount } from "@/lib/pricing";
import { randomOrderNumber } from "@/lib/order-number";
import { notify } from "./notification.service";
import { autoCreatePurchaseOrder } from "./purchase.service";

type QStatus = Parameters<typeof assertTransition<any>>[1];

export interface LineDraft {
  room: string; fabricCode: string; curtainType: string; color?: string;
  widthM: number; heightM: number; quantity: number; pricePerM2: number; discount: Discount; mode?: "AREA" | "PIECE";
}
export interface QuoteDraft {
  kind: "CURTAINS" | "MAINTENANCE" | "ACCESSORY";
  customerId: string; inspectionId?: string | null; validUntil?: Date | null; lines: LineDraft[];
  installationCost: number; installationFree: boolean; accessoriesCost: number; transportCost: number; otherCosts: number;
  orderDiscount: Discount;
}

const log = (actor: Actor, id: string, action: string, x: { from?: string; to?: string; note?: string; reason?: string; orderId?: string } = {}) =>
  db.activity.create({ data: { entity: "quotation", entityId: id, userId: actor.id, action, fromState: x.from, toState: x.to, note: x.note, reason: x.reason, orderId: x.orderId } });

async function usersWithRole(role: "ACCOUNTING" | "PURCHASING") {
  return db.user.findMany({ where: { role, active: true }, select: { id: true } });
}

async function load(id: string) {
  const q = await db.quotation.findUnique({ where: { id }, include: { _count: { select: { lines: true } }, approvals: true } });
  if (!q) throw new WorkflowError("عرض السعر مش موجود");
  return q;
}

/** A paid inspection fee is credited against the total (decision: inspection fee is deducted). */
async function inspectionCreditFor(inspectionId: string | null | undefined, customerId: string) {
  if (!inspectionId) return 0;
  const i = await db.inspection.findUnique({ where: { id: inspectionId } });
  if (!i || i.customerId !== customerId) throw new WorkflowError("المعاينة دي مش بتاعة العميل ده");
  return i.feePaid && !i.feeWaived ? Number(i.fee) : 0;
}

export async function listQuotations(status?: string) {
  return db.quotation.findMany({
    where: status ? { status: status as any } : undefined,
    orderBy: { createdAt: "desc" }, take: 200,
    include: { customer: { select: { id: true, name: true } } },
  });
}

export async function getQuotation(id: string) {
  const q = await db.quotation.findUnique({
    where: { id },
    include: { customer: true, inspection: { select: { id: true, number: true } }, lines: { orderBy: { position: "asc" } }, approvals: { orderBy: { createdAt: "asc" } }, order: { select: { id: true, number: true } } },
  });
  if (!q) return null;
  const versions = await db.quotation.findMany({ where: { number: q.number }, orderBy: { version: "asc" }, select: { id: true, version: true, status: true } });
  const acts = await db.activity.findMany({ where: { entity: "quotation", entityId: { in: versions.map(v => v.id) } }, orderBy: { createdAt: "asc" } });
  const ids = [...new Set([q.salesRepId, ...acts.map(a => a.userId), ...q.approvals.map(a => a.byUserId)])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...q, versions, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

export async function listDoneInspections(customerId: string, type?: "INSPECTION" | "MEASUREMENT") {
  return db.inspection.findMany({
    where: { customerId, status: "DONE", ...(type ? { type } : {}) }, orderBy: { completedAt: "desc" },
    include: { measurements: { orderBy: { id: "asc" } } },
  });
}

export async function saveQuotation(actor: Actor, draft: QuoteDraft, id?: string) {
  requirePermission(actor, "quotation:create");
  const existing = id ? await db.quotation.findUnique({ where: { id } }) : null;
  if (id && !existing) throw new WorkflowError("عرض السعر مش موجود");
  if (existing && existing.status !== "DRAFT") throw new WorkflowError("العرض ده مش مسودة. اعمل نسخة جديدة عشان تعدّل.");
  if (draft.lines.length === 0) throw new WorkflowError("أضف ستارة واحدة على الأقل");

  const customerId = existing?.customerId ?? draft.customerId;
  const kind = existing?.kind ?? draft.kind;
  if (existing && draft.kind !== existing.kind) throw new WorkflowError("نوع العرض ما ينفعش يتغيّر");
  const mode: "AREA" | "PIECE" = kind === "CURTAINS" ? "AREA" : "PIECE";
  const inspectionId = existing ? existing.inspectionId : draft.inspectionId ?? null;
  if (!existing && !(await db.customer.findUnique({ where: { id: customerId }, select: { id: true } }))) throw new WorkflowError("اختار العميل");

  const credit = await inspectionCreditFor(inspectionId, customerId);
  const t = calcQuote({
    lines: draft.lines.map(l => ({ widthM: mode === "PIECE" ? 1 : l.widthM, heightM: mode === "PIECE" ? 1 : l.heightM, quantity: l.quantity, pricePerM2: l.pricePerM2, discount: l.discount, mode })),
    installationCost: draft.installationCost, installationFree: draft.installationFree,
    accessoriesCost: draft.accessoriesCost, transportCost: draft.transportCost, otherCosts: draft.otherCosts,
    orderDiscount: draft.orderDiscount, inspectionCredit: credit,
  });

  // Snapshot cost from the catalogue (never sent to the browser); the price is whatever Sales confirmed on the line.
  const fabrics = await db.fabric.findMany({ where: { code: { in: draft.lines.map(l => l.fabricCode) } }, select: { id: true, code: true, costPerM2: true } });
  const byCode = new Map(fabrics.map(f => [f.code.toLowerCase(), f]));
  const lineRows = draft.lines.map((l, i) => {
    const f = byCode.get(l.fabricCode.toLowerCase());
    return {
      position: i + 1, mode, room: l.room, fabricId: f?.id ?? null, fabricCode: l.fabricCode || "—", curtainType: l.curtainType || "—", color: l.color || null,
      widthM: mode === "PIECE" ? 1 : l.widthM, heightM: mode === "PIECE" ? 1 : l.heightM, quantity: l.quantity, areaM2: t.lines[i].areaM2, pricePerM2: l.pricePerM2,
      costPerM2: f ? Number(f.costPerM2) : 0, discountType: l.discount.type, discountValue: l.discount.value, lineTotal: t.lines[i].total,
    };
  });
  const data = {
    validUntil: draft.validUntil ?? null,
    installationCost: draft.installationCost, installationFree: draft.installationFree, accessoriesCost: draft.accessoriesCost,
    transportCost: draft.transportCost, otherCosts: draft.otherCosts,
    orderDiscountType: draft.orderDiscount.type, orderDiscountValue: draft.orderDiscount.value, inspectionCredit: t.inspectionCredit,
    totalCurtains: t.totalCurtains, totalAreaM2: t.totalAreaM2, fabricsTotal: t.fabricsTotal, extrasTotal: t.extrasTotal,
    discountsTotal: t.discountsTotal, grandTotal: t.grandTotal,
  };

  if (existing) {
    await db.$transaction([
      db.quotationLine.deleteMany({ where: { quotationId: existing.id } }),
      db.quotation.update({ where: { id: existing.id }, data: { ...data, lines: { create: lineRows } } }),
    ]);
    await log(actor, existing.id, "update", { note: `الإجمالي ${t.grandTotal}` });
    return existing.id;
  }
  const q = await db.quotation.create({ data: { ...data, kind, customerId, inspectionId, salesRepId: actor.id, lines: { create: lineRows } } });
  await log(actor, q.id, "create", { to: "DRAFT", note: `الإجمالي ${t.grandTotal}` });
  return q.id;
}

async function move(actor: Actor, id: string, to: QStatus, ctxExtra: Record<string, unknown> = {}, reason?: string, data: Record<string, unknown> = {}) {
  const q = await load(id);
  assertTransition(quotationMachine as any, q.status as any, to, actor, { lineCount: q._count.lines, ...ctxExtra }, reason);
  await db.quotation.update({ where: { id }, data: { status: to as any, ...data } });
  await log(actor, id, "transition", { from: q.status, to, reason: reason?.trim() || undefined });
  return q;
}

export async function submitForReview(actor: Actor, id: string) {
  const q = await move(actor, id, "PENDING_ACCOUNTING");
  for (const u of await usersWithRole("ACCOUNTING")) await notify(u.id, `عرض سعر رقم ${q.number} في انتظار مراجعتك`, `/quotations/${id}`);
}

const REVIEW = { APPROVED: "ACCOUNTING_APPROVED", REJECTED: "ACCOUNTING_REJECTED", CHANGES_REQUESTED: "ACCOUNTING_CHANGES_REQUESTED" } as const;

export async function review(actor: Actor, id: string, decision: keyof typeof REVIEW, reason?: string) {
  const q = await move(actor, id, REVIEW[decision], {}, reason);
  await db.approval.create({ data: { target: "QUOTATION", quotationId: id, decision, reason: reason?.trim() || null, byUserId: actor.id } });
  const label = decision === "APPROVED" ? "اتعتمد" : decision === "REJECTED" ? "اترفض" : "الحسابات طلبت تعديله";
  await notify(q.salesRepId, `عرض سعر رقم ${q.number}: ${label}`, `/quotations/${id}`);
}

export async function sendToCustomer(actor: Actor, id: string) {
  await move(actor, id, "SENT_TO_CUSTOMER");
}

const CUSTOMER = {
  APPROVED: "CUSTOMER_APPROVED", CHANGES_REQUESTED: "CUSTOMER_CHANGES_REQUESTED", REJECTED: "CUSTOMER_REJECTED", NO_RESPONSE: "NO_RESPONSE",
} as const;

export async function recordCustomerDecision(actor: Actor, id: string, decision: keyof typeof CUSTOMER, via?: string, reason?: string) {
  await move(actor, id, CUSTOMER[decision], { decisionVia: via?.trim() }, reason, {
    customerDecisionAt: new Date(), customerDecisionVia: via?.trim() || null,
  });
  if (decision === "APPROVED") {
    try { await convertToOrder(actor, id); } catch { /* stays "customer approved": the manual convert button is still there */ }
  }
}

const REVISABLE = ["ACCOUNTING_REJECTED", "ACCOUNTING_CHANGES_REQUESTED", "CUSTOMER_CHANGES_REQUESTED"];

/** Keeps the previous version untouched and starts a new draft that goes back through Accounting. */
export async function newVersion(actor: Actor, id: string, changeNote: string) {
  requirePermission(actor, "quotation:create");
  if (!changeNote.trim()) throw new WorkflowError("اكتب إيه اللي اتعدّل");
  const q = await db.quotation.findUnique({ where: { id }, include: { lines: true } });
  if (!q) throw new WorkflowError("عرض السعر مش موجود");
  if (!REVISABLE.includes(q.status)) throw new WorkflowError("مينفعش تعمل نسخة جديدة من العرض ده في حالته الحالية");
  const { id: _i, lines, createdAt: _c, ...rest } = q;
  const n = await db.$transaction(async tx => {
    const created = await tx.quotation.create({
      data: {
        ...rest, version: q.version + 1, parentId: q.id, status: "DRAFT", changeNote: changeNote.trim(),
        customerDecisionAt: null, customerDecisionVia: null,
        lines: { create: lines.map(({ id: _l, quotationId: _q, ...l }) => l) },
      },
    });
    await tx.quotation.update({ where: { id: q.id }, data: { status: "SUPERSEDED" } });
    return created;
  });
  await log(actor, q.id, "superseded", { from: q.status, to: "SUPERSEDED", note: `اتحل محله النسخة ${n.version}` });
  await log(actor, n.id, "new-version", { to: "DRAFT", note: `نسخة ${n.version} من النسخة ${q.version}`, reason: changeNote.trim() });
  return n.id;
}

async function freeOrderNumber() {
  for (let i = 0; i < 40; i++) {
    const n = randomOrderNumber();
    if (!(await db.order.findUnique({ where: { number: n }, select: { id: true } }))) return n;
  }
  throw new WorkflowError("مفيش أرقام أوردرات فاضية");
}

export async function convertToOrder(actor: Actor, id: string) {
  requirePermission(actor, "order:convert");
  const q = await load(id);
  assertTransition(quotationMachine as any, q.status as any, "CONVERTED", actor, { accountingApproved: q.approvals.some(a => a.decision === "APPROVED") });
  if (q.grandTotal == null) throw new WorkflowError("إجمالي العرض مش محسوب");
  let order!: { id: string; number: number };
  for (let attempt = 0; ; attempt++) {
    const number = await freeOrderNumber();
    try {
      order = await db.$transaction(async tx => {
        const o = await tx.order.create({
          data: { number, kind: q.kind, customerId: q.customerId, quotationId: q.id, salesRepId: q.salesRepId, totalPrice: q.grandTotal!, approvedAt: q.customerDecisionAt ?? new Date(), approvalVia: q.customerDecisionVia },
        });
        await tx.quotation.update({ where: { id }, data: { status: "CONVERTED" } });
        await tx.activity.create({ data: { entity: "quotation", entityId: id, userId: actor.id, action: "transition", fromState: q.status, toState: "CONVERTED", orderId: o.id } });
        await tx.activity.create({ data: { entity: "order", entityId: o.id, orderId: o.id, userId: actor.id, action: "create", toState: "NEW", note: `من عرض سعر ${q.number} نسخة ${q.version}` } });
        return o;
      });
      break;
    } catch (e: any) {
      if (e?.code === "P2002" && attempt < 3) continue; // the same number was taken a moment ago: draw another
      throw e;
    }
  }
  await autoCreatePurchaseOrder(actor, order.id);
  return order;
}
