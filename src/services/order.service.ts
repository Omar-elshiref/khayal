import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { requirePermission } from "@/lib/rbac";
import { WorkflowError } from "@/lib/workflow";

export async function listOrders(status?: string) {
  return db.order.findMany({
    where: status ? { status: status as any } : undefined, orderBy: { createdAt: "desc" }, take: 200,
    include: { customer: { select: { id: true, name: true } } },
  });
}

export async function getOrder(id: string) {
  const o = await db.order.findUnique({
    where: { id },
    include: {
      customer: true,
      quotation: { include: { lines: { orderBy: { position: "asc" } } } },
      purchaseOrders: { orderBy: { createdAt: "asc" }, include: { supplier: { select: { name: true } }, _count: { select: { items: true } } } },
      installations: { orderBy: { createdAt: "asc" }, select: { id: true, number: true, status: true, scheduledAt: true } },
      tickets: { orderBy: { createdAt: "desc" } },
      warranty: true,
    },
  });
  if (!o) return null;
  const versionIds = (await db.quotation.findMany({ where: { number: o.quotation.number }, select: { id: true } })).map(v => v.id);
  const acts = await db.activity.findMany({
    where: {
      OR: [
        { orderId: id },
        { entity: "quotation", entityId: { in: versionIds } },
        ...(o.quotation.inspectionId ? [{ entity: "inspection", entityId: o.quotation.inspectionId }] : []),
      ],
    },
    orderBy: { createdAt: "asc" },
  });
  const payers = await db.payment.findMany({ where: { orderId: id }, select: { byUserId: true } });
  const ids = [...new Set([o.salesRepId, ...acts.map(a => a.userId), ...payers.map(p => p.byUserId)])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...o, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

/** Orders are never deleted (rule 11); an Admin cancels them with a reason and the open purchase orders are cancelled too. */
export async function cancelOrder(actor: Actor, id: string, reason: string) {
  requirePermission(actor, "order:cancel");
  if (!reason.trim()) throw new WorkflowError("سبب الإلغاء مطلوب");
  const o = await db.order.findUnique({ where: { id } });
  if (!o) throw new WorkflowError("الأوردر مش موجود");
  if (o.status === "CANCELLED" || o.status === "COMPLETED") throw new WorkflowError("الأوردر ده اتقفل خلاص");
  await db.$transaction([
    db.order.update({ where: { id }, data: { status: "CANCELLED", cancelReason: reason.trim() } }),
    db.purchaseOrder.updateMany({ where: { orderId: id, status: { notIn: ["RECEIVED", "CANCELLED"] } }, data: { status: "CANCELLED", cancelReason: "اتلغى الأوردر" } }),
    db.activity.create({ data: { entity: "order", entityId: id, orderId: id, userId: actor.id, action: "cancel", fromState: o.status, toState: "CANCELLED", reason: reason.trim() } }),
  ]);
}
