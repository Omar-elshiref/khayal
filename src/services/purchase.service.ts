import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { requirePermission } from "@/lib/rbac";
import { assertTransition, purchaseMachine, orderMachine, WorkflowError } from "@/lib/workflow";
import { calcPurchase } from "@/lib/pricing";
import { notify } from "./notification.service";

type PStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "AWAITING_PURCHASE" | "PURCHASED" | "IN_PRODUCTION" | "READY" | "RECEIVED" | "POSTPONED" | "CANCELLED";

export const PROCUREMENT_STAGES = ["NEW", "AWAITING_PURCHASE_APPROVAL", "PURCHASE_APPROVED", "ORDERED_FROM_SUPPLIER", "IN_PRODUCTION", "READY_TO_RECEIVE", "RECEIVED"] as const;
const RANK: Record<string, number> = {
  DRAFT: 0, CHANGES_REQUESTED: 0, REJECTED: 0, PENDING_APPROVAL: 1, APPROVED: 2, AWAITING_PURCHASE: 2, POSTPONED: 2,
  PURCHASED: 3, IN_PRODUCTION: 4, READY: 5, RECEIVED: 6,
};
const EDITABLE: PStatus[] = ["DRAFT", "CHANGES_REQUESTED", "REJECTED"];

export interface PoItemDraft { fabricCode: string; curtainType: string; widthM: number; heightM: number; quantity: number; unitCost: number }
export interface PoDraft { orderId: string; supplierId: string; expectedDelivery: Date | null; notes?: string; items: PoItemDraft[] }

const plog = (actor: Actor, po: { id: string; orderId: string }, action: string, x: { from?: string; to?: string; note?: string; reason?: string } = {}) =>
  db.activity.create({ data: { entity: "purchase", entityId: po.id, orderId: po.orderId, userId: actor.id, action, fromState: x.from, toState: x.to, note: x.note, reason: x.reason } });

async function usersWithRole(role: "ACCOUNTING" | "PURCHASING") {
  return db.user.findMany({ where: { role, active: true }, select: { id: true } });
}

/** The order's procurement stage follows its slowest active purchase order. */
export async function syncOrderStatus(orderId: string, actor: Actor) {
  const o = await db.order.findUnique({ where: { id: orderId }, include: { purchaseOrders: { select: { status: true } } } });
  if (!o || !(PROCUREMENT_STAGES as readonly string[]).includes(o.status)) return;
  const active = o.purchaseOrders.filter(p => p.status !== "CANCELLED");
  const rank = active.length ? Math.min(...active.map(p => RANK[p.status] ?? 0)) : 0;
  const next = PROCUREMENT_STAGES[rank];
  if (next === o.status) return;
  await db.order.update({ where: { id: orderId }, data: { status: next } });
  await db.activity.create({ data: { entity: "order", entityId: orderId, orderId, userId: actor.id, action: "status-sync", fromState: o.status, toState: next } });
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
  if (id && !existing) throw new WorkflowError("طلب الشراء مش موجود");
  if (existing && !EDITABLE.includes(existing.status as PStatus)) throw new WorkflowError("طلب الشراء ده ما ينفعش يتعدّل في حالته الحالية");

  const orderId = existing?.orderId ?? d.orderId;
  const order = await db.order.findUnique({ where: { id: orderId }, select: { status: true } });
  if (!order) throw new WorkflowError("الأوردر مش موجود");
  if (!existing && !(PROCUREMENT_STAGES as readonly string[]).includes(order.status)) throw new WorkflowError("الأوردر ده خلّص مرحلة الشراء أو اتلغى");
  if (!(await db.supplier.findUnique({ where: { id: d.supplierId }, select: { id: true } }))) throw new WorkflowError("اختار المورد");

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
  if (!po) throw new WorkflowError("طلب الشراء مش موجود");
  assertTransition(purchaseMachine as any, po.status as any, to as any, actor, { itemCount: po._count.items }, reason);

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
  if (po.status === "PENDING_APPROVAL" && ["APPROVED", "REJECTED", "CHANGES_REQUESTED"].includes(to)) {
    await db.approval.create({ data: { target: "PURCHASE_ORDER", purchaseOrderId: id, decision: to as any, reason: reason?.trim() || null, byUserId: actor.id } });
  }
  await plog(actor, po, "transition", { from: po.status, to, reason: reason?.trim() || undefined });
  await syncOrderStatus(po.orderId, actor);

  if (to === "PENDING_APPROVAL") for (const u of await usersWithRole("ACCOUNTING")) await notify(u.id, `طلب شراء رقم ${po.number} في انتظار موافقتك`, `/purchasing/${id}`);
  if (po.status === "PENDING_APPROVAL" && ["APPROVED", "REJECTED", "CHANGES_REQUESTED"].includes(to))
    for (const u of await usersWithRole("PURCHASING")) await notify(u.id, `طلب شراء رقم ${po.number}: ${to === "APPROVED" ? "اتعتمد" : to === "REJECTED" ? "اترفض" : "مطلوب تعديل"}`, `/purchasing/${id}`);
}

/** Rule 3: ready for installation only after approval + purchase + receipt of every required item. */
export async function markOrderReadyForInstall(actor: Actor, orderId: string) {
  requirePermission(actor, "purchase:update-status");
  await syncOrderStatus(orderId, actor);
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: {
      purchaseOrders: { where: { status: { not: "CANCELLED" } }, include: { items: true } },
      quotation: { include: { lines: true } },
    },
  });
  if (!o) throw new WorkflowError("الأوردر مش موجود");

  const need = new Map<string, number>();
  for (const l of o.quotation.lines) need.set(l.fabricCode.toLowerCase(), (need.get(l.fabricCode.toLowerCase()) ?? 0) + l.quantity);
  const have = new Map<string, number>();
  for (const p of o.purchaseOrders) for (const i of p.items) have.set(i.fabricCode.toLowerCase(), (have.get(i.fabricCode.toLowerCase()) ?? 0) + i.quantity);
  const missing = [...need].filter(([code, q]) => (have.get(code) ?? 0) < q).map(([code]) => code);
  if (missing.length) throw new WorkflowError(`طلبات الشراء مش مغطية كل الأصناف. ناقص: ${missing.join("، ")}`);

  const allReceived = o.purchaseOrders.length > 0 && o.purchaseOrders.every(p => p.status === "RECEIVED");
  assertTransition(orderMachine as any, o.status as any, "READY_FOR_INSTALL", actor, { allItemsReceived: allReceived });
  await db.order.update({ where: { id: orderId }, data: { status: "READY_FOR_INSTALL" } });
  await db.activity.create({ data: { entity: "order", entityId: orderId, orderId, userId: actor.id, action: "transition", fromState: o.status, toState: "READY_FOR_INSTALL" } });
  await notify(o.salesRepId, `أوردر رقم ${o.number} جاهز للتركيب`, `/orders/${orderId}`);
}
