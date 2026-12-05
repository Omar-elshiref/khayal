import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";

export class CustomerError extends Error {
  constructor(message: string, public existingId?: string) { super(message); }
}

export interface CustomerInput {
  name: string; phone: string; phone2?: string; address: string; mapUrl?: string; notes?: string;
}

export async function listCustomers(search?: string) {
  const q = search?.trim();
  const digits = q ? normalizePhone(q) : "";
  return db.customer.findMany({
    where: q
      ? { OR: [
          { name: { contains: q, mode: "insensitive" } },
          ...(digits.length >= 3 ? [{ phone: { contains: digits } }, { phone2: { contains: digits } }] : []),
        ] }
      : undefined,
    orderBy: { createdAt: "desc" },
    take: 100,
    select: { id: true, name: true, phone: true, address: true, createdAt: true },
  });
}

export async function getCustomer(id: string) {
  const c = await db.customer.findUnique({
    where: { id },
    include: {
      contactLog: { orderBy: { createdAt: "desc" }, take: 30 },
      _count: { select: { inspections: true, quotations: true, orders: true } },
    },
  });
  if (!c) return null;
  const ids = [...new Set([c.salesRepId, ...c.contactLog.map(l => l.byUserId)].filter(Boolean) as string[])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...c, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

async function assertNoDuplicate(phones: string[], exceptId?: string) {
  const dup = await db.customer.findFirst({
    where: { id: exceptId ? { not: exceptId } : undefined, OR: [{ phone: { in: phones } }, { phone2: { in: phones } }] },
    select: { id: true, name: true },
  });
  if (dup) throw new CustomerError(`الرقم ده مسجّل قبل كده للعميل: ${dup.name}`, dup.id);
}

export async function createCustomer(actorId: string, d: CustomerInput) {
  const phone = normalizePhone(d.phone);
  const phone2 = d.phone2 ? normalizePhone(d.phone2) : undefined;
  await assertNoDuplicate([phone, ...(phone2 ? [phone2] : [])]);
  const c = await db.customer.create({
    data: { name: d.name.trim(), phone, phone2, address: d.address.trim(), mapUrl: d.mapUrl, notes: d.notes?.trim() || null, salesRepId: actorId },
  });
  await db.activity.create({ data: { entity: "customer", entityId: c.id, userId: actorId, action: "create", note: c.name } });
  return c;
}

export async function updateCustomer(actorId: string, id: string, d: CustomerInput) {
  const phone = normalizePhone(d.phone);
  const phone2 = d.phone2 ? normalizePhone(d.phone2) : null;
  await assertNoDuplicate([phone, ...(phone2 ? [phone2] : [])], id);
  await db.customer.update({
    where: { id },
    data: { name: d.name.trim(), phone, phone2, address: d.address.trim(), mapUrl: d.mapUrl ?? null, notes: d.notes?.trim() || null },
  });
  await db.activity.create({ data: { entity: "customer", entityId: id, userId: actorId, action: "update" } });
}

export async function addContactNote(actorId: string, customerId: string, note: string) {
  await db.contactLog.create({ data: { customerId, byUserId: actorId, note: note.trim() } });
}
