import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { requirePermission } from "@/lib/rbac";

export interface SupplierInput { name: string; phone?: string; address?: string; rating?: number; notes?: string }

export const listSuppliers = () =>
  db.supplier.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { purchaseOrders: true } } } });

export const getSupplier = (id: string) =>
  db.supplier.findUnique({
    where: { id },
    include: { purchaseOrders: { orderBy: { createdAt: "desc" }, take: 50, select: { id: true, number: true, status: true, totalCost: true, expectedDelivery: true, receivedAt: true } } },
  });

const clean = (d: SupplierInput) => ({
  name: d.name.trim(), phone: d.phone?.trim() || null, address: d.address?.trim() || null,
  rating: d.rating ?? null, notes: d.notes?.trim() || null,
});

export async function createSupplier(actor: Actor, d: SupplierInput) {
  requirePermission(actor, "supplier:manage");
  const s = await db.supplier.create({ data: clean(d) });
  await db.activity.create({ data: { entity: "supplier", entityId: s.id, userId: actor.id, action: "create", note: s.name } });
  return s;
}

export async function updateSupplier(actor: Actor, id: string, d: SupplierInput) {
  requirePermission(actor, "supplier:manage");
  await db.supplier.update({ where: { id }, data: clean(d) });
  await db.activity.create({ data: { entity: "supplier", entityId: id, userId: actor.id, action: "update" } });
}
