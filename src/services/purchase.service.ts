import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { requirePermission } from "@/lib/rbac";
import { assertTransition, purchaseMachine, WorkflowError } from "@/lib/workflow";
import { calcPurchase } from "@/lib/pricing";
import { missingCodes } from "@/lib/coverage";
import { notify } from "./notification.service";

type PStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "AWAITING_PURCHASE" | "PURCHASED" | "IN_PRODUCTION" | "READY" | "RECEIVED" | "POSTPONED" | "CANCELLED";

export const PROCUREMENT_STAGES = ["NEW", "AWAITING_PURCHASE_APPROVAL", "PURCHASE_APPROVED", "ORDERED_FROM_SUPPLIER", "IN_PRODUCTION", "READY_TO_RECEIVE", "RECEIVED"] as const;
const RANK: Record<string, number> = {
  DRAFT: 0, CHANGES_REQUESTED: 0, REJECTED: 0, PENDING_APPROVAL: 1, APPROVED: 2, AWAITING_PURCHASE: 2, POSTPONED: 2,
  PURCHASED: 3, IN_PRODUCTION: 4, READY: 5, RECEIVED: 6,
};
const EDITABLE: PStatus[] = ["DRAFT", "CHANGES_REQUESTED", "REJECTED"];

export interface PoItemDraft { fabricCode: string; curtainType: string; widthM: number; heightM: number; quantity: number; unitCost: number }
export interface PoDraft { orderId: string; supplierId: string | null; expectedDelivery: Date | null; notes?: string; items: PoItemDraft[] }

const plog = (actor: Actor, po: { id: string; orderId: string }, action: string, x: { from?: string; to?: string; note?: string; reason?: string } = {}) =>
  db.activity.create({ data: { entity: "purchase", entityId: po.id, orderId: po.orderId, userId: actor.id, action, fromState: x.from, toState: x.to, note: x.note, reason: x.reason } });

const usersWithRole = (role: "ACCOUNTING" | "PURCHASING") => db.user.findMany({ where: { role, active: true }, select: { id: true } });

/**
 * The order's procurement stage follows its slowest active purchase order.
 * Once every active purchase order is manufactured (or received) and covers every required item,
 * the order moves straight on to "ready for installation" and Sales is told to inform the customer.
 */
export async function syncOrderStatus(orderId: string, actor: Actor) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: {
      purchaseOrders: { select: { status: true, items: { select: { fabricCode: true, quantity: true } } } },
      quotation: { select: { lines: { select: { fabricCode: true, quantity: true } } } },
    },
  });
  if (!o || !(PROCUREMENT_STAGES as readonly string[]).includes(o.status)) return;
  const active = o.purchaseOrders.filter(p => p.status !== "CANCELLED");
  const rank = active.length ? Math.min(...active.map(p => RANK[p.status] ?? 0)) : 0;
  let next: string = PROCUREMENT_STAGES[rank];
  const done = active.length > 0 && active.every(p => p.status === "READY" || p.status === "RECEIVED");
  if (done && missingCodes(o.quotation.lines, active).length === 0) next = "READY_FOR_INSTALL";
  if (next === o.status) return;
  await db.order.update({ where: { id: orderId }, data: { status: next as any } });
  await db.activity.create({ data: { entity: "order", entityId: orderId, orderId, userId: actor.id, action: "status-sync", fromState: o.status, toState: next } });
  if (next === "READY_FOR_INSTALL") await notify(o.salesRepId, `أوردر ${o.number} اتصنّع: بلّغ العميل واحجز موعد التركيب`, `/orders/${orderId}`);
}

export async function listPurchaseOrders(status?: string) {
  return db.purchaseOrder.findMany({
    where: status ? { status: status as any } : undefined, orderBy: { createdAt: "desc" }, take: 200,
    include: { supplier: { select: { name: true } }, order: { select: { number: true, customer: { select: { name: true } } } } },
  });
}

export async function getPurchaseOrder(id: string) {
  const po = await db.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true, items: { orderBy: { id: "asc" } }, approvals: { orderBy: { createdAt: "asc" } },
      order: { select: { id: true, number: true, status: true, customer: { select: { name: true } } } },
    },
  });
  if (!po) return null;
  const acts = await db.activity.findMany({ where: { entity: "purchase", entityId: id }, orderBy: { createdAt: "asc" } });
  const people = await db.user.findMany({ where: { id: { in: [...new Set(acts.map(a => a.userId))] } }, select: { id: true, name: true } });
  return { ...po, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

export async function getOrderForPurchase(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    select: { id: true, number: true, status: true, customer: { select: { name: true } }, quotation: { select: { lines: { orderBy: { position: "asc" }, select: { fabricCode: true, curtainType: true, widthM: true, heightM: true, quantity: true, costPerM2: true } } } } },
  });
}

export async function savePurchaseOrder(actor: Actor, d: PoDraft, id?: string) {
  requirePermission(actor, "purchase:create");
  if (d.items.length === 0) throw new WorkflowError("أضف صنف واحد على الأقل");
  const existing = id ? await db.purchaseOrder.findUnique({ where: { id } }) : null;
  if (id && !existing) throw new WorkflowError("أمر الشراء مش موجود");
  if (existing && !EDITABLE.includes(existing.status as PStatus)) throw new WorkflowError("أمر الشراء ده ما ينفعش يتعدّل في حالته الحالية");

  const orderId = existing?.orderId ?? d.orderId;
  const order = await db.order.findUnique({ where: { id: orderId }, select: { status: true } });
  if (!order) throw new WorkflowError("الأوردر مش موجود");
  if (!existing && !(PROCUREMENT_STAGES as readonly string[]).includes(order.status)) throw new WorkflowError("الأوردر ده خلّص مرحلة الشراء أو اتلغى");
  if (d.supplierId && !(await db.supplier.findUnique({ where: { id: d.supplierId }, select: { id: true } }))) throw new WorkflowError("المورد مش موجود");

  const t = calcPurchase(d.items);
  const rows = d.items.map((i, k) => ({ ...i, lineCost: t.lines[k] }));
  const data = { supplierId: d.supplierId, expectedDelivery: d.expectedDelivery, notes: d.notes?.trim() || null, totalCost: t.total };

  if (existing) {
    await db.$transaction([
      db.purchaseItem.deleteMany({ where: { purchaseOrderId: existing.id } }),
      db.purchaseOrder.update({ where: { id: existing.id }, data: { ...data, items: { create: rows } } }),
    ]);
    await plog(actor, existing, "update", { note: `التكلفة ${t.total}` });
    return existing.id;
  }
  const po = await db.purchaseOrder.create({ data: { ...data, orderId, items: { create: rows } } });
  await plog(actor, po, "create", { to: "DRAFT", note: `التكلفة ${t.total}` });
  await syncOrderStatus(orderId, actor);
  return po.id;
}

export async function transitionPO(actor: Actor, id: string, to: PStatus, reason?: string) {
  const po = await db.purchaseOrder.findUnique({ where: { id }, include: { _count: { select: { items: true } } } });
  if (!po) throw new WorkflowError("أمر الشراء مش موجود");
  const zeroCost = await db.purchaseItem.count({ where: { purchaseOrderId: id, unitCost: { lte: 0 } } });
  assertTransition(purchaseMachine as any, po.status as any, to as any, actor,
    { itemCount: po._count.items, zeroCost, hasSupplierOrder: !!(po.supplierId && po.supplierOrderNo) }, reason);
  if (to === "PENDING_APPROVAL" && zeroCost > 0) throw new WorkflowError("فيه أصناف من غير تكلفة. اكتب التكلفة الأول.");

  const now = new Date();
  await db.purchaseOrder.update({
    where: { id },
    data: {
      status: to,
      ...(to === "PURCHASED" ? { purchasedAt: now } : {}),
      ...(to === "READY" ? { readyAt: now } : {}),
      ...(to === "RECEIVED" ? { receivedAt: now } : {}),
      ...(to === "POSTPONED" ? { postponeReason: reason?.trim() } : {}),
      ...(to === "CANCELLED" ? { cancelReason: reason?.trim() } : {}),
    },
  });
  const reviewed = po.status === "PENDING_APPROVAL" && ["APPROVED", "REJECTED", "CHANGES_REQUESTED"].includes(to);
  if (reviewed) await db.approval.create({ data: { target: "PURCHASE_ORDER", purchaseOrderId: id, decision: to as any, reason: reason?.trim() || null, byUserId: actor.id } });
  await plog(actor, po, "transition", { from: po.status, to, reason: reason?.trim() || undefined });
  await syncOrderStatus(po.orderId, actor);

  if (to === "PENDING_APPROVAL") for (const u of await usersWithRole("ACCOUNTING")) await notify(u.id, `أمر شراء رقم ${po.number} في انتظار موافقتك`, `/purchasing/${id}`);
  if (reviewed) for (const u of await usersWithRole("PURCHASING")) await notify(u.id, `أمر شراء رقم ${po.number}: ${to === "APPROVED" ? "اتعتمد" : to === "REJECTED" ? "اترفض" : "مطلوب تعديل"}`, `/purchasing/${id}`);
  if (to === "IN_PRODUCTION" || to === "READY") {
    const o = await db.order.findUnique({ where: { id: po.orderId }, select: { number: true, salesRepId: true } });
    await notify(o?.salesRepId, `أوردر ${o?.number}: ${to === "IN_PRODUCTION" ? "جاري التصنيع" : "تم التصنيع"} — بلّغ العميل`, `/orders/${po.orderId}`);
  }
}

/** Purchasing places the order with the supplier and records the supplier's own order number against Khayal's order. */
export async function placeSupplierOrder(actor: Actor, id: string, d: { supplierId: string; supplierOrderNo: string }) {
  requirePermission(actor, "purchase:update-status");
  const po = await db.purchaseOrder.findUnique({ where: { id } });
  if (!po) throw new WorkflowError("أمر الشراء مش موجود");
  if (po.status !== "APPROVED") throw new WorkflowError("لازم الحسابات تعتمد أمر الشراء الأول");
  const no = d.supplierOrderNo.trim();
  if (!no) throw new WorkflowError("اكتب رقم الأوردر عند المورد");
  if (!(await db.supplier.findUnique({ where: { id: d.supplierId }, select: { id: true } }))) throw new WorkflowError("اختار المورد");
  await db.purchaseOrder.update({ where: { id }, data: { supplierId: d.supplierId, supplierOrderNo: no } });
  await plog(actor, po, "supplier-order", { note: `رقم أوردر المورد: ${no}` });
  await transitionPO(actor, id, "PURCHASED");
}

/** Created automatically when the customer approves the quotation: items and cost come from the quotation / fabric catalogue. */
export async function autoCreatePurchaseOrder(actor: Actor, orderId: string) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: { quotation: { include: { lines: { orderBy: { position: "asc" } }, inspection: { select: { supplierId: true } } } } },
  });
  if (!o) return null;
  const items = o.quotation.lines.map(l => ({
    fabricCode: l.fabricCode, curtainType: l.curtainType, widthM: l.widthM, heightM: l.heightM, quantity: l.quantity,
    unitCost: Math.round(Number(l.costPerM2) * Number(l.widthM) * Number(l.heightM) * 100) / 100,
  }));
  const complete = items.every(i => i.unitCost > 0);
  const t = calcPurchase(items.map(i => ({ quantity: i.quantity, unitCost: i.unitCost })));
  const po = await db.purchaseOrder.create({
    data: {
      orderId, supplierId: o.quotation.inspection?.supplierId ?? null, status: complete ? "PENDING_APPROVAL" : "DRAFT", totalCost: t.total,
      notes: complete ? null : "تكلفة بعض الأصناف مش محددة في الكتالوج. أكملها قبل الإرسال للحسابات.",
      items: { create: items.map((i, k) => ({ ...i, lineCost: t.lines[k] })) },
    },
  });
  await plog(actor, po, "create", { to: po.status, note: `تلقائي من عرض السعر — التكلفة ${t.total}` });
  await syncOrderStatus(orderId, actor);
  if (complete) for (const u of await usersWithRole("ACCOUNTING")) await notify(u.id, `أمر شراء رقم ${po.number} (أوردر ${o.number}) في انتظار موافقتك`, `/purchasing/${po.id}`);
  else for (const u of await usersWithRole("PURCHASING")) await notify(u.id, `أمر شراء رقم ${po.number} (أوردر ${o.number}): أكمل تكلفة الأصناف`, `/purchasing/${po.id}`);
  return po;
}
