import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can, requirePermission } from "@/lib/rbac";
import { assertTransition, installationMachine, WorkflowError } from "@/lib/workflow";
import { notify } from "./notification.service";

type IStatus = "NOT_SCHEDULED" | "SCHEDULED" | "ASSIGNED" | "WAITING" | "IN_PROGRESS" | "DONE" | "POSTPONED" | "FAILED";
const EDITABLE: IStatus[] = ["NOT_SCHEDULED", "SCHEDULED", "ASSIGNED", "WAITING", "POSTPONED", "FAILED"];
const derive = (at: Date | null, tech: string | null): IStatus => (at && tech ? "ASSIGNED" : at ? "SCHEDULED" : "NOT_SCHEDULED");

const ORDER_FOR: Record<IStatus, string> = {
  NOT_SCHEDULED: "READY_FOR_INSTALL", SCHEDULED: "INSTALL_SCHEDULED", ASSIGNED: "INSTALL_SCHEDULED", WAITING: "INSTALL_SCHEDULED",
  IN_PROGRESS: "INSTALLING", DONE: "INSTALLED", POSTPONED: "POSTPONED", FAILED: "POSTPONED",
};

const ownsOrAdmin = (a: Actor, techId: string | null) => a.role === "ADMIN" || techId === a.id;
const technicianOnly = (a: Actor) => !can(a, "installation:schedule");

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

async function assertTechnician(id: string | null | undefined) {
  if (!id) return null;
  const t = await db.user.findFirst({ where: { id, role: "TECHNICIAN", active: true } });
  if (!t) throw new WorkflowError("الفني ده مش موجود أو معطّل");
  return t.id;
}

async function load(id: string) {
  const i = await db.installation.findUnique({ where: { id } });
  if (!i) throw new WorkflowError("طلب التركيب مش موجود");
  return i;
}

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
  return rows.map(r => ({ ...r, technicianName: r.technicianId ? names[r.technicianId] ?? "—" : null }));
}

export async function getInstallation(actor: Actor, id: string) {
  const i = await db.installation.findUnique({
    where: { id },
    include: { order: { select: { id: true, number: true, status: true, customer: true, quotation: { select: { lines: { orderBy: { position: "asc" } } } } } } },
  });
  if (!i) return null;
  if (technicianOnly(actor) && i.technicianId !== actor.id) return null;
  const acts = await db.activity.findMany({ where: { entity: "installation", entityId: id }, orderBy: { createdAt: "asc" } });
  const ids = [...new Set([i.technicianId, ...acts.map(a => a.userId)].filter(Boolean) as string[])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...i, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

export async function createInstallation(actor: Actor, d: { orderId: string; scheduledAt: Date | null; technicianId?: string | null; notes?: string }) {
  requirePermission(actor, "installation:schedule");
  const o = await db.order.findUnique({ where: { id: d.orderId }, include: { _count: { select: { installations: true } } } });
  if (!o) throw new WorkflowError("الأوردر مش موجود");
  if (o.status !== "READY_FOR_INSTALL") throw new WorkflowError("الأوردر لسه مش جاهز للتركيب");
  if (o._count.installations > 0) throw new WorkflowError("فيه طلب تركيب لنفس الأوردر بالفعل. عدّل موعده من صفحته.");
  const technicianId = await assertTechnician(d.technicianId);
  const status = derive(d.scheduledAt, technicianId);
  const i = await db.installation.create({ data: { orderId: d.orderId, status, scheduledAt: d.scheduledAt, technicianId, notes: d.notes?.trim() || null } });
  await log(actor, i, "create", { to: status });
  await syncOrder(d.orderId, status, actor);
  if (technicianId) await notify(technicianId, `مهمة تركيب جديدة — أوردر ${o.number}`, `/installations/${i.id}`);
  return i;
}

export async function schedule(actor: Actor, id: string, at: Date) {
  requirePermission(actor, "installation:schedule");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as IStatus)) throw new WorkflowError("التركيب ده اتقفل أو شغال حاليًا");
  const status = derive(at, i.technicianId);
  await db.installation.update({ where: { id }, data: { scheduledAt: at, status, reason: null } });
  await log(actor, i, i.scheduledAt ? "reschedule" : "schedule", { from: i.status, to: status });
  await syncOrder(i.orderId, status, actor);
  if (i.technicianId) await notify(i.technicianId, "اتحدد أو اتغيّر موعد تركيب", `/installations/${id}`);
}

export async function assignTechnician(actor: Actor, id: string, techId: string) {
  requirePermission(actor, "installation:schedule");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as IStatus)) throw new WorkflowError("التركيب ده اتقفل أو شغال حاليًا");
  const technicianId = await assertTechnician(techId);
  const status = derive(i.scheduledAt, technicianId);
  await db.installation.update({ where: { id }, data: { technicianId, status } });
  await log(actor, i, "assign", { from: i.status, to: status, note: technicianId! });
  await syncOrder(i.orderId, status, actor);
  await notify(technicianId, "اتسندت لك مهمة تركيب", `/installations/${id}`);
}

export async function transition(actor: Actor, id: string, to: IStatus, reason?: string, notes?: string) {
  const i = await load(id);
  const t = assertTransition(installationMachine as any, i.status as any, to as any, actor, {}, reason);
  if (t.permission === "installation:execute" && !ownsOrAdmin(actor, i.technicianId)) throw new WorkflowError("FORBIDDEN");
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
    await notify(o?.salesRepId, `تم تركيب أوردر ${o?.number}`, `/orders/${i.orderId}`);
    for (const u of await db.user.findMany({ where: { role: "ACCOUNTING", active: true }, select: { id: true } }))
      await notify(u.id, `أوردر ${o?.number} اتركّب وجاهز للتحصيل والإغلاق`, `/orders/${i.orderId}`);
  }
  if (to === "POSTPONED" || to === "FAILED") await notify(o?.salesRepId, `تركيب أوردر ${o?.number}: ${to === "FAILED" ? "تعذر" : "اتأجل"} — حدد موعد جديد`, `/installations/${id}`);
}
