import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can, requirePermission } from "@/lib/rbac";
import { assertTransition, installationMachine, WorkflowError } from "@/lib/workflow";
import type { parseAssignment } from "@/lib/tech-assignment";
import { notify } from "./notification.service";

type TechAssignment = ReturnType<typeof parseAssignment>;
type IStatus = "NOT_SCHEDULED" | "SCHEDULED" | "ASSIGNED" | "WAITING" | "IN_PROGRESS" | "DONE" | "POSTPONED" | "FAILED";
const EDITABLE: IStatus[] = ["NOT_SCHEDULED", "SCHEDULED", "ASSIGNED", "WAITING", "POSTPONED", "FAILED"];
// Sales fixes the date with the customer (SCHEDULED = waiting for Purchasing); Purchasing picks the technician (ASSIGNED).
const derive = (at: Date | null, hasTech: boolean): IStatus => (at && hasTech ? "ASSIGNED" : at ? "SCHEDULED" : "NOT_SCHEDULED");

const ORDER_FOR: Record<IStatus, string> = {
  NOT_SCHEDULED: "READY_FOR_INSTALL", SCHEDULED: "INSTALL_SCHEDULED", ASSIGNED: "INSTALL_SCHEDULED", WAITING: "INSTALL_SCHEDULED",
  IN_PROGRESS: "INSTALLING", DONE: "INSTALLED", POSTPONED: "POSTPONED", FAILED: "POSTPONED",
};

const coordinator = (a: Actor) => can(a, "installation:assign") || can(a, "installation:schedule");
const technicianOnly = (a: Actor) => !coordinator(a);

const log = (actor: Actor, i: { id: string; orderId: string }, action: string, x: { from?: string; to?: string; note?: string; reason?: string } = {}) =>
  db.activity.create({ data: { entity: "installation", entityId: i.id, orderId: i.orderId, userId: actor.id, action, fromState: x.from, toState: x.to, note: x.note, reason: x.reason } });

/** The order's stage follows its installation. A finished installation moves the order straight on to collection. */
async function syncOrder(orderId: string, inst: IStatus, actor: Actor) {
  const o = await db.order.findUnique({ where: { id: orderId } });
  if (!o || o.status === "CANCELLED" || o.status === "COMPLETED") return;
  const steps = inst === "DONE" ? ["INSTALLED", "PENDING_COLLECTION"] : [ORDER_FOR[inst]];
  let from = o.status as string;
  for (const to of steps) {
    if (to === from) continue;
    await db.order.update({ where: { id: orderId }, data: { status: to as any } });
    await db.activity.create({ data: { entity: "order", entityId: orderId, orderId, userId: actor.id, action: "status-sync", fromState: from, toState: to } });
    from = to;
  }
}

async function load(id: string) {
  const i = await db.installation.findUnique({ where: { id } });
  if (!i) throw new WorkflowError("طلب التركيب مش موجود");
  return i;
}
const purchasingIds = async () => (await db.user.findMany({ where: { role: "PURCHASING", active: true }, select: { id: true } })).map(u => u.id);

export const listTechnicians = () =>
  db.user.findMany({ where: { role: "TECHNICIAN", active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });

export async function listInstallations(actor: Actor, status?: string) {
  const rows = await db.installation.findMany({
    where: { ...(status ? { status: status as any } : {}), ...(technicianOnly(actor) ? { technicianId: actor.id } : {}) },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }], take: 200,
    include: { order: { select: { number: true, customer: { select: { name: true } } } } },
  });
  const techs = await db.user.findMany({ where: { id: { in: rows.map(r => r.technicianId).filter(Boolean) as string[] } }, select: { id: true, name: true } });
  const names = Object.fromEntries(techs.map(t => [t.id, t.name]));
  return rows.map(r => ({ ...r, technicianName: r.technicianId ? names[r.technicianId] ?? "—" : r.externalTechName ? `${r.externalTechName} (المورد)` : null }));
}

export async function getInstallation(actor: Actor, id: string) {
  const i = await db.installation.findUnique({
    where: { id },
    include: {
      supplier: { select: { name: true } },
      order: { select: { id: true, number: true, kind: true, status: true, customer: true, quotation: { select: { lines: { orderBy: { position: "asc" } } } } } },
    },
  });
  if (!i) return null;
  if (technicianOnly(actor) && i.technicianId !== actor.id) return null;
  const acts = await db.activity.findMany({ where: { entity: "installation", entityId: id }, orderBy: { createdAt: "asc" } });
  const ids = [...new Set([i.technicianId, ...acts.map(a => a.userId)].filter(Boolean) as string[])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...i, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

/** Sales creates the request with the customer's date; Purchasing is told to pick the technician and confirm. */
export async function createInstallation(actor: Actor, d: { orderId: string; scheduledAt: Date | null; notes?: string }) {
  requirePermission(actor, "installation:schedule");
  const o = await db.order.findUnique({ where: { id: d.orderId }, include: { _count: { select: { installations: true } } } });
  if (!o) throw new WorkflowError("الأوردر مش موجود");
  if (o.status !== "READY_FOR_INSTALL") throw new WorkflowError("الأوردر لسه مش جاهز للتركيب");
  if (o._count.installations > 0) throw new WorkflowError("فيه طلب تركيب لنفس الأوردر بالفعل. عدّل موعده من صفحته.");
  const status = derive(d.scheduledAt, false);
  const i = await db.installation.create({ data: { orderId: d.orderId, status, scheduledAt: d.scheduledAt, notes: d.notes?.trim() || null } });
  await log(actor, i, "create", { to: status });
  await syncOrder(d.orderId, status, actor);
  for (const u of await purchasingIds()) await notify(u, `طلب تركيب جديد لأوردر ${o.number}: حدد الفني وأكد الموعد`, `/installations/${i.id}`);
  return i;
}

export async function schedule(actor: Actor, id: string, at: Date) {
  requirePermission(actor, "installation:schedule");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as IStatus)) throw new WorkflowError("التركيب ده اتقفل أو شغال حاليًا");
  const status = derive(at, !!i.techSource);
  await db.installation.update({ where: { id }, data: { scheduledAt: at, status, reason: null } });
  await log(actor, i, i.scheduledAt ? "reschedule" : "schedule", { from: i.status, to: status });
  await syncOrder(i.orderId, status, actor);
  for (const u of await purchasingIds()) await notify(u, "اتحدد أو اتغيّر موعد تركيب: راجعه وأكده", `/installations/${id}`);
  if (i.technicianId) await notify(i.technicianId, "اتغيّر موعد تركيب مسند لك", `/installations/${id}`);
}

/** Purchasing picks Khayal's technician or the supplier's. */
export async function assignTechnician(actor: Actor, id: string, a: TechAssignment) {
  requirePermission(actor, "installation:assign");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as IStatus)) throw new WorkflowError("التركيب ده اتقفل أو شغال حاليًا");
  if (!i.scheduledAt) throw new WorkflowError("الموعد لسه ما اتحددش. اطلب من المبيعات تحدده مع العميل.");
  let data: Prisma.InstallationUncheckedUpdateInput;
  if (a.source === "KHAYAL") {
    const t = await db.user.findFirst({ where: { id: a.technicianId, role: "TECHNICIAN", active: true } });
    if (!t) throw new WorkflowError("اختار فني من فنيين خيال");
    data = { techSource: "KHAYAL", technicianId: t.id, supplierId: null, externalTechName: null, externalTechPhone: null };
  } else {
    const s = await db.supplier.findUnique({ where: { id: a.supplierId }, select: { id: true } });
    if (!s) throw new WorkflowError("اختار المورد");
    data = { techSource: "SUPPLIER", technicianId: null, supplierId: s.id, externalTechName: a.externalTechName.trim(), externalTechPhone: a.externalTechPhone?.trim() || null };
  }
  const status = derive(i.scheduledAt, true);
  await db.installation.update({ where: { id }, data: { ...data, status } });
  await log(actor, i, "assign", { from: i.status, to: status, note: a.source === "KHAYAL" ? "فني خيال" : `فني المورد: ${a.externalTechName.trim()}` });
  await syncOrder(i.orderId, status, actor);
  if (a.source === "KHAYAL") await notify(a.technicianId, "اتسندت لك مهمة تركيب", `/installations/${id}`);
}

export async function transition(actor: Actor, id: string, to: IStatus, reason?: string, notes?: string) {
  const i = await load(id);
  assertTransition(installationMachine as any, i.status as any, to as any, actor, {}, reason);
  if (!coordinator(actor) && i.technicianId !== actor.id) throw new WorkflowError("FORBIDDEN");
  const now = new Date();
  const note = notes?.trim();
  await db.installation.update({
    where: { id },
    data: {
      status: to,
      ...(to === "IN_PROGRESS" ? { arrivedAt: now } : {}),
      ...(to === "DONE" ? { finishedAt: now } : {}),
      ...(to === "POSTPONED" || to === "FAILED" ? { reason: reason?.trim() } : {}),
      ...(note ? { notes: i.notes ? `${i.notes}\n${note}` : note } : {}),
    },
  });
  await log(actor, i, "transition", { from: i.status, to, reason: reason?.trim() || undefined, note });
  await syncOrder(i.orderId, to, actor);

  const o = await db.order.findUnique({ where: { id: i.orderId }, select: { number: true, salesRepId: true } });
  if (to === "DONE") {
    const accounting = (await db.user.findMany({ where: { role: "ACCOUNTING", active: true }, select: { id: true } })).map(u => u.id);
    await notify(o?.salesRepId, `تم تركيب أوردر ${o?.number}`, `/orders/${i.orderId}`);
    for (const u of await purchasingIds()) await notify(u, `أوردر ${o?.number} اتركّب: سجّل التحصيل وبلّغ المبيعات والحسابات`, `/orders/${i.orderId}`);
    for (const u of accounting) await notify(u, `أوردر ${o?.number} اتركّب وجاي للتحصيل والإغلاق`, `/orders/${i.orderId}`);
  }
  if (to === "POSTPONED" || to === "FAILED") await notify(o?.salesRepId, `تركيب أوردر ${o?.number}: ${to === "FAILED" ? "تعذر" : "اتأجل"} — حدد موعد جديد`, `/installations/${id}`);
  if (to === "WAITING") await notify(o?.salesRepId, `اتأكد موعد تركيب أوردر ${o?.number}: بلّغ العميل`, `/installations/${id}`);
}
