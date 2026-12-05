import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { requirePermission } from "@/lib/rbac";

export class FabricError extends Error {}

export interface FabricInput {
  code: string; name: string; curtainType: string; color?: string; category?: string;
  pricePerM2: number; costPerM2: number; available: boolean;
}

export const listFabricsAdmin = (q?: string) =>
  db.fabric.findMany({
    where: q?.trim() ? { OR: [{ code: { contains: q.trim(), mode: "insensitive" } }, { name: { contains: q.trim(), mode: "insensitive" } }] } : undefined,
    orderBy: { code: "asc" }, take: 300,
  });

export const getFabric = (id: string) => db.fabric.findUnique({ where: { id } });

/** For the quotation editor: no cost fields leave the server. */
export const listSellableFabrics = () =>
  db.fabric.findMany({ where: { available: true }, orderBy: { code: "asc" }, select: { code: true, name: true, curtainType: true, color: true, pricePerM2: true } });

async function assertUniqueCode(code: string, exceptId?: string) {
  const dup = await db.fabric.findFirst({ where: { code: { equals: code, mode: "insensitive" }, id: exceptId ? { not: exceptId } : undefined } });
  if (dup) throw new FabricError("كود القماش ده موجود قبل كده");
}

export async function createFabric(actor: Actor, d: FabricInput) {
  requirePermission(actor, "catalog:manage");
  const code = d.code.trim();
  await assertUniqueCode(code);
  const f = await db.fabric.create({ data: { ...d, code, name: d.name.trim(), curtainType: d.curtainType.trim(), color: d.color?.trim() || null, category: d.category?.trim() || null } });
  await db.activity.create({ data: { entity: "fabric", entityId: f.id, userId: actor.id, action: "create", note: `${code} — بيع ${d.pricePerM2} / تكلفة ${d.costPerM2}` } });
  return f;
}

export async function updateFabric(actor: Actor, id: string, d: FabricInput) {
  requirePermission(actor, "catalog:manage");
  const cur = await getFabric(id);
  if (!cur) throw new FabricError("القماش مش موجود");
  const code = d.code.trim();
  await assertUniqueCode(code, id);
  await db.fabric.update({ where: { id }, data: { ...d, code, name: d.name.trim(), curtainType: d.curtainType.trim(), color: d.color?.trim() || null, category: d.category?.trim() || null } });
  const priceChanged = Number(cur.pricePerM2) !== d.pricePerM2 || Number(cur.costPerM2) !== d.costPerM2;
  await db.activity.create({
    data: {
      entity: "fabric", entityId: id, userId: actor.id, action: priceChanged ? "price-change" : "update",
      note: priceChanged ? `${code}: بيع ${Number(cur.pricePerM2)}→${d.pricePerM2} / تكلفة ${Number(cur.costPerM2)}→${d.costPerM2}` : code,
    },
  });
}
