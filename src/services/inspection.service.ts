import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can, requirePermission } from "@/lib/rbac";
import { assertTransition, inspectionMachine, WorkflowError } from "@/lib/workflow";
import { notify } from "./notification.service";

type Status = "NEW" | "SCHEDULED" | "ASSIGNED" | "CONFIRMED" | "DONE" | "NOT_DONE" | "POSTPONED" | "CANCELLED";
const EDITABLE: Status[] = ["NEW", "SCHEDULED", "ASSIGNED", "CONFIRMED", "POSTPONED", "NOT_DONE"];

const derive = (scheduledAt: Date | null, technicianId: string | null): Status =>
  scheduledAt && technicianId ? "ASSIGNED" : scheduledAt ? "SCHEDULED" : "NEW";

/** Technicians only see/touch inspections assigned to them (Admin sees all). */
const ownsOrAdmin = (a: Actor, techId: string | null) => a.role === "ADMIN" || techId === a.id;

async function load(id: string) {
  const i = await db.inspection.findUnique({ where: { id }, include: { _count: { select: { measurements: true } } } });
  if (!i) throw new WorkflowError("الطلب مش موجود");
  return i;
}

const log = (actor: Actor, id: string, action: string, extra: { from?: string; to?: string; note?: string; reason?: string } = {}) =>
  db.activity.create({ data: { entity: "inspection", entityId: id, userId: actor.id, action, fromState: extra.from, toState: extra.to, note: extra.note, reason: extra.reason } });

export const listTechnicians = () =>
  db.user.findMany({ where: { role: "TECHNICIAN", active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });

export async function listInspections(actor: Actor, status?: string) {
  const technicianOnly = !can(actor, "inspection:create") && !can(actor, "inspection:assign");
  const rows = await db.inspection.findMany({
    where: { ...(status ? { status: status as Status } : {}), ...(technicianOnly ? { technicianId: actor.id } : {}) },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }],
    take: 200,
    include: { customer: { select: { id: true, name: true } } },
  });
  const techs = await db.user.findMany({ where: { id: { in: rows.map(r => r.technicianId).filter(Boolean) as string[] } }, select: { id: true, name: true } });
  const names = Object.fromEntries(techs.map(t => [t.id, t.name]));
  return rows.map(r => ({ ...r, technicianName: r.technicianId ? names[r.technicianId] ?? "—" : null }));
}

export async function getInspection(actor: Actor, id: string) {
  const i = await db.inspection.findUnique({
    where: { id },
    include: { customer: true, measurements: { orderBy: { id: "asc" } } },
  });
  if (!i) return null;
  const technicianOnly = !can(actor, "inspection:create") && !can(actor, "inspection:assign");
  if (technicianOnly && i.technicianId !== actor.id) return null;
  const acts = await db.activity.findMany({ where: { entity: "inspection", entityId: id }, orderBy: { createdAt: "asc" } });
  const ids = [...new Set([i.salesRepId, i.technicianId, ...acts.map(a => a.userId)].filter(Boolean) as string[])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...i, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

async function assertTechnician(id: string | null | undefined) {
  if (!id) return null;
  const t = await db.user.findFirst({ where: { id, role: "TECHNICIAN", active: true } });
  if (!t) throw new WorkflowError("الفني ده مش موجود أو معطّل");
  return t.id;
}

export async function createInspection(actor: Actor, d: {
  customerId: string; type: "INSPECTION" | "MEASUREMENT"; scheduledAt: Date | null;
  fee: number; feeWaived: boolean; technicianId?: string | null; notes?: string;
}) {
  requirePermission(actor, "inspection:create");
  if (!(await db.customer.findUnique({ where: { id: d.customerId }, select: { id: true } }))) throw new WorkflowError("اختار العميل");
  if (d.technicianId) requirePermission(actor, "inspection:assign");
  const technicianId = await assertTechnician(d.technicianId);
  const status = derive(d.scheduledAt, technicianId);
  const i = await db.inspection.create({
    data: {
      customerId: d.customerId, type: d.type, status, scheduledAt: d.scheduledAt,
      fee: d.feeWaived ? 0 : d.fee, feeWaived: d.feeWaived, salesRepId: actor.id, technicianId, notes: d.notes?.trim() || null,
    },
  });
  await log(actor, i.id, "create", { to: status });
  if (technicianId) await notify(technicianId, `طلب معاينة جديد رقم ${i.number}`, `/inspections/${i.id}`);
  return i;
}

export async function schedule(actor: Actor, id: string, at: Date) {
  requirePermission(actor, "inspection:create");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as Status)) throw new WorkflowError("الطلب ده اتقفل، ما ينفعش تغيّر موعده");
  const status = derive(at, i.technicianId);
  await db.inspection.update({ where: { id }, data: { scheduledAt: at, status } });
  await log(actor, id, i.scheduledAt ? "reschedule" : "schedule", { from: i.status, to: status });
  if (i.technicianId) await notify(i.technicianId, `اتغيّر موعد معاينة رقم ${i.number}`, `/inspections/${id}`);
}

export async function assignTechnician(actor: Actor, id: string, techId: string) {
  requirePermission(actor, "inspection:assign");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as Status)) throw new WorkflowError("الطلب ده اتقفل");
  const technicianId = await assertTechnician(techId);
  const status = derive(i.scheduledAt, technicianId);
  await db.inspection.update({ where: { id }, data: { technicianId, status } });
  await log(actor, id, "assign", { from: i.status, to: status, note: technicianId! });
  await notify(technicianId, `اتسندت لك معاينة رقم ${i.number}`, `/inspections/${id}`);
}

export async function transition(actor: Actor, id: string, to: Status, reason?: string) {
  const i = await load(id);
  const t = assertTransition(inspectionMachine, i.status as Status, to, actor, { measurementCount: i._count.measurements }, reason);
  if (t.permission === "inspection:execute" && !ownsOrAdmin(actor, i.technicianId)) throw new WorkflowError("FORBIDDEN");
  await db.inspection.update({
    where: { id },
    data: { status: to, ...(to === "DONE" ? { completedAt: new Date() } : {}), ...(to === "CANCELLED" ? { cancelReason: reason } : {}) },
  });
  await log(actor, id, "transition", { from: i.status, to, reason: reason?.trim() || undefined });
  if (to === "DONE" || to === "NOT_DONE") await notify(i.salesRepId, `معاينة رقم ${i.number}: ${to === "DONE" ? "اتنفذت" : "ماتنفذتش"}`, `/inspections/${id}`);
  if (to === "CONFIRMED") await notify(i.technicianId, `اتأكد موعد معاينة رقم ${i.number}`, `/inspections/${id}`);
}

export async function addMeasurement(actor: Actor, id: string, m: { label: string; widthM: number; heightM: number; notes?: string }) {
  requirePermission(actor, "inspection:execute");
  const i = await load(id);
  if (!ownsOrAdmin(actor, i.technicianId)) throw new WorkflowError("FORBIDDEN");
  if (i.status !== "CONFIRMED") throw new WorkflowError("المقاسات بتتسجل بعد تأكيد الموعد وقبل إنهاء المعاينة");
  await db.measurement.create({ data: { inspectionId: id, label: m.label.trim(), widthM: m.widthM, heightM: m.heightM, notes: m.notes?.trim() || null } });
  await log(actor, id, "measurement-add", { note: `${m.label} ${m.widthM}×${m.heightM}` });
}

export async function deleteMeasurement(actor: Actor, id: string, measurementId: string) {
  requirePermission(actor, "inspection:execute");
  const i = await load(id);
  if (!ownsOrAdmin(actor, i.technicianId)) throw new WorkflowError("FORBIDDEN");
  if (i.status !== "CONFIRMED") throw new WorkflowError("ما ينفعش تعدّل المقاسات بعد إنهاء المعاينة");
  const m = await db.measurement.findFirst({ where: { id: measurementId, inspectionId: id } });
  if (!m) return;
  await db.measurement.delete({ where: { id: measurementId } });
  await log(actor, id, "measurement-delete", { note: `${m.label} ${m.widthM}×${m.heightM}` });
}

export async function markFeePaid(actor: Actor, id: string) {
  requirePermission(actor, "payment:record");
  const i = await load(id);
  if (i.feeWaived || Number(i.fee) <= 0) throw new WorkflowError("المعاينة دي من غير رسوم");
  if (i.feePaid) return;
  await db.inspection.update({ where: { id }, data: { feePaid: true } });
  await log(actor, id, "fee-paid", { note: String(i.fee) });
}
