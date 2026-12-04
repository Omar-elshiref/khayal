import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PERMISSIONS, type Permission, type Role } from "@/lib/rbac";

export class UserError extends Error {}

export type Overrides = { grant?: Permission[]; revoke?: Permission[] } | null;

export const listUsers = () =>
  db.user.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, active: true } });

export const getUser = (id: string) =>
  db.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, role: true, active: true, permissionOverrides: true } });

async function otherActiveAdmins(exceptId: string) {
  return db.user.count({ where: { role: "ADMIN", active: true, id: { not: exceptId } } });
}

export async function createUser(actorId: string, d: { name: string; email: string; role: Role; password: string }) {
  const email = d.email.trim().toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new UserError("الإيميل ده مستخدم قبل كده");
  const user = await db.user.create({
    data: { name: d.name.trim(), email, role: d.role, passwordHash: await bcrypt.hash(d.password, 12) },
  });
  await db.activity.create({ data: { entity: "user", entityId: user.id, userId: actorId, action: "create", toState: d.role, note: email } });
  return user;
}

export async function updateUser(
  actorId: string,
  id: string,
  d: { name: string; role: Role; active: boolean; overrides: Overrides },
) {
  const current = await getUser(id);
  if (!current) throw new UserError("المستخدم مش موجود");

  const losesAdmin = current.role === "ADMIN" && current.active && (d.role !== "ADMIN" || !d.active);
  if (losesAdmin) {
    if (id === actorId) throw new UserError("ما ينفعش تعطّل نفسك أو تنزّل صلاحيتك");
    if ((await otherActiveAdmins(id)) === 0) throw new UserError("لازم يفضل أدمن واحد شغال على الأقل");
  }

  await db.user.update({
    where: { id },
    data: { name: d.name.trim(), role: d.role, active: d.active, permissionOverrides: d.overrides ?? Prisma.DbNull },
  });

  await db.activity.create({
    data: {
      entity: "user", entityId: id, userId: actorId, action: "update",
      fromState: `${current.role}${current.active ? "" : " (معطّل)"}`,
      toState: `${d.role}${d.active ? "" : " (معطّل)"}`,
      note: d.overrides ? "تخصيص صلاحيات" : null,
    },
  });
}

export async function resetPassword(actorId: string, id: string, password: string) {
  await db.user.update({ where: { id }, data: { passwordHash: await bcrypt.hash(password, 12) } });
  await db.activity.create({ data: { entity: "user", entityId: id, userId: actorId, action: "reset-password" } });
}

/** Turns the form's per-permission choices into the stored grant/revoke lists. */
export function buildOverrides(choices: Record<string, string>): Overrides {
  const grant: Permission[] = [];
  const revoke: Permission[] = [];
  for (const p of PERMISSIONS) {
    if (choices[p] === "grant") grant.push(p);
    if (choices[p] === "revoke") revoke.push(p);
  }
  return grant.length || revoke.length ? { grant, revoke } : null;
}
