import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can, requirePermission } from "@/lib/rbac";
import { assertTransition, inspectionMachine, WorkflowError } from "@/lib/workflow";
import { notify } from "./notification.service";

type Status = "NEW" | "SCHEDULED" | "ASSIGNED" | "CONFIRMED" | "DONE" | "NOT_DONE" | "POSTPONED" | "CANCELLED";
const EDITABLE: Status[] = ["NEW", "SCHEDULED", "ASSIGNED", "CONFIRMED", "POSTPONED", "NOT_DONE"];

/** Sales sets the customer's date -> SCHEDULED (waiting for Purchasing). Purchasing assigns a technician -> ASSIGNED. */
const derive = (scheduledAt: Date | null, hasTech: boolean): Status => (scheduledAt && hasTech ? "ASSIGNED" : scheduledAt ? "SCHEDULED" : "NEW");

const ownsOrAdmin = (a: Actor, techId: string | null) => a.role === "ADMIN" || techId === a.id;
const isDeskUser = (a: Actor) => can(a, "inspection:create") || can(a, "inspection:assign");

export interface TechAssignment {
  source: "KHAYAL" | "SUPPLIER";
  technicianId?: string; supplierId?: string; externalTechName?: string; externalTechPhone?: string;
}

async function load(id: string) {
  const i = await db.inspection.findUnique({ where: { id }, include: { _count: { select: { measurements: true } } } });
  if (!i) throw new WorkflowError("الطلب مش موجود");
  return i;
}

const log = (actor: Actor, id: string, action: string, extra: { from?: string; to?: string; note?: string; reason?: string } = {}) =>
  db.activity.create({ data: { entity: "inspection", entityId: id, userId: actor.id, action, fromState: extra.from, toState: extra.to, note: extra.note, reason: extra.reason } });

const usersWithRole = (role: "PURCHASING" | "ACCOUNTING") => db.user.findMany({ where: { role, active: true }, select: { id: true } });
async function notifyPurchasing(title: string, link: string) {
  for (const u of await usersWithRole("PURCHASING")) await notify(u.id, title, link);
}

export const listTechnicians = () =>
  db.user.findMany({ where: { role: "TECHNICIAN", active: true }, select: { id: true, name: true }, orderBy: { name: "asc" } });

/** The technician's name as the customer-facing side may see it (no supplier name). */
export const techName = (i: { technicianId: string | null; externalTechName: string | null }, names: Record<string, string>) =>
  i.technicianId ? names[i.technicianId] ?? "—" : i.externalTechName ?? null;

export async function listInspections(actor: Actor, status?: string) {
  const rows = await db.inspection.findMany({
    where: { ...(status ? { status: status as Status } : {}), ...(isDeskUser(actor) ? {} : { technicianId: actor.id }) },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "desc" }], take: 200,
    include: { customer: { select: { id: true, name: true } } },
  });
  const techs = await db.user.findMany({ where: { id: { in: rows.map(r => r.technicianId).filter(Boolean) as string[] } }, select: { id: true, name: true } });
  const names = Object.fromEntries(techs.map(t => [t.id, t.name]));
  return rows.map(r => ({ ...r, technicianName: techName(r, names) }));
}

export async function getInspection(actor: Actor, id: string) {
  const i = await db.inspection.findUnique({
    where: { id },
    include: { customer: true, measurements: { orderBy: { id: "asc" } }, supplier: { select: { id: true, name: true } } },
  });
  if (!i) return null;
  if (!isDeskUser(actor) && i.technicianId !== actor.id) return null;
  const acts = await db.activity.findMany({ where: { entity: "inspection", entityId: id }, orderBy: { createdAt: "asc" } });
  const ids = [...new Set([i.salesRepId, i.technicianId, ...acts.map(a => a.userId)].filter(Boolean) as string[])];
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  return { ...i, activities: acts, names: Object.fromEntries(people.map(p => [p.id, p.name])) as Record<string, string> };
}

/** Sales: opens the request with the date agreed with the customer. With a date it goes straight to the Purchasing Manager. */
export async function createInspection(actor: Actor, d: {
  customerId: string; type: "INSPECTION" | "MEASUREMENT"; scheduledAt: Date | null; fee: number; feeWaived: boolean; notes?: string;
}) {
  requirePermission(actor, "inspection:create");
  if (!(await db.customer.findUnique({ where: { id: d.customerId }, select: { id: true } }))) throw new WorkflowError("اختار العميل");
  const status = derive(d.scheduledAt, false);
  const i = await db.inspection.create({
    data: { customerId: d.customerId, type: d.type, status, scheduledAt: d.scheduledAt, fee: d.feeWaived ? 0 : d.fee, feeWaived: d.feeWaived, salesRepId: actor.id, notes: d.notes?.trim() || null },
  });
  await log(actor, i.id, "create", { to: status });
  if (d.scheduledAt) await notifyPurchasing(`طلب ${d.type === "MEASUREMENT" ? "رفع مقاسات" : "معاينة"} جديد رقم ${i.number} محتاج فني`, `/inspections/${i.id}`);
  return i;
}

/** Sales sets / changes the customer's date; Purchasing may move it when the supplier or technician proposes another time. */
export async function schedule(actor: Actor, id: string, at: Date) {
  if (!can(actor, "inspection:create") && !can(actor, "inspection:assign")) requirePermission(actor, "inspection:create");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as Status)) throw new WorkflowError("الطلب ده اتقفل، ما ينفعش تغيّر موعده");
  const status = derive(at, !!i.techSource);
  await db.inspection.update({ where: { id }, data: { scheduledAt: at, status } });
  await log(actor, id, i.scheduledAt ? "reschedule" : "schedule", { from: i.status, to: status });
  if (can(actor, "inspection:assign")) await notify(i.salesRepId, `اتغيّر موعد ${i.type === "MEASUREMENT" ? "رفع المقاسات" : "المعاينة"} رقم ${i.number}: بلّغ العميل`, `/inspections/${id}`);
  else await notifyPurchasing(`العميل غيّر موعد طلب رقم ${i.number}`, `/inspections/${id}`);
  if (i.technicianId) await notify(i.technicianId, `اتغيّر موعد زيارة رقم ${i.number}`, `/inspections/${id}`);
}

/** Purchasing: a Khayal technician, or the supplier's technician (by name). */
export async function assignTechnician(actor: Actor, id: string, a: TechAssignment) {
  requirePermission(actor, "inspection:assign");
  const i = await load(id);
  if (!EDITABLE.includes(i.status as Status)) throw new WorkflowError("الطلب ده اتقفل");
  if (!i.scheduledAt) throw new WorkflowError("الموعد لسه ما اتحددش. اطلب من المبيعات تحدده مع العميل.");

  let data: Prisma.InspectionUncheckedUpdateInput;
  if (a.source === "KHAYAL") {
    const t = a.technicianId ? await db.user.findFirst({ where: { id: a.technicianId, role: "TECHNICIAN", active: true } }) : null;
    if (!t) throw new WorkflowError("اختار فني من فنيين خيال");
    data = { techSource: "KHAYAL", technicianId: t.id, supplierId: null, externalTechName: null, externalTechPhone: null };
  } else {
    const s = a.supplierId ? await db.supplier.findUnique({ where: { id: a.supplierId }, select: { id: true } }) : null;
    if (!s) throw new WorkflowError("اختار المورد");
    if (!a.externalTechName?.trim()) throw new WorkflowError("اكتب اسم فني المورد");
    data = { techSource: "SUPPLIER", technicianId: null, supplierId: s.id, externalTechName: a.externalTechName.trim(), externalTechPhone: a.externalTechPhone?.trim() || null };
  }
  const status = derive(i.scheduledAt, true);
  await db.inspection.update({ where: { id }, data: { ...data, status } });
  await log(actor, id, "assign", { from: i.status, to: status, note: a.source === "KHAYAL" ? "فني خيال" : `فني المورد: ${a.externalTechName?.trim()}` });
  if (a.source === "KHAYAL") await notify(a.technicianId, `اتسندت لك زيارة رقم ${i.number}`, `/inspections/${id}`);
}

export async function transition(actor: Actor, id: string, to: Status, reason?: string) {
  const i = await load(id);
  const t = assertTransition(inspectionMachine, i.status as Status, to, actor, {}, reason);
  if (t.permission === "inspection:execute" && !ownsOrAdmin(actor, i.technicianId)) throw new WorkflowError("FORBIDDEN");
  await db.inspection.update({
    where: { id },
    data: { status: to, ...(to === "DONE" ? { completedAt: new Date() } : {}), ...(to === "CANCELLED" ? { cancelReason: reason } : {}) },
  });
  await log(actor, id, "transition", { from: i.status, to, reason: reason?.trim() || undefined });

  const what = i.type === "MEASUREMENT" ? "رفع المقاسات" : "المعاينة";
  if (to === "CONFIRMED") await notify(i.salesRepId, `اتأكد موعد ${what} رقم ${i.number}: بلّغ العميل`, `/inspections/${id}`);
  if (to === "DONE") await notify(i.salesRepId, `${what} رقم ${i.number} اتنفّذت${i.type === "MEASUREMENT" ? ": سجّل المقاسات واللون والنوع" : ""}`, `/inspections/${id}`);
  if (to === "NOT_DONE" || to === "POSTPONED") await notify(i.salesRepId, `${what} رقم ${i.number}: ${to === "NOT_DONE" ? "ماتمتش" : "اتأجلت"}`, `/inspections/${id}`);
  if ((to === "POSTPONED" || to === "CANCELLED") && can(actor, "inspection:create")) await notifyPurchasing(`طلب رقم ${i.number}: ${to === "CANCELLED" ? "اتلغى" : "اتأجل"} من المبيعات`, `/inspections/${id}`);
}

/** Sales records what the visit found: size, curtain type and colour per window (also allowed for Khayal's own technician). */
function assertCanMeasure(actor: Actor, i: { technicianId: string | null; status: string }) {
  const sales = can(actor, "inspection:create");
  const tech = can(actor, "inspection:execute") && ownsOrAdmin(actor, i.technicianId);
  if (!sales && !tech) throw new WorkflowError("FORBIDDEN");
  if (i.status !== "CONFIRMED" && i.status !== "DONE") throw new WorkflowError("المقاسات بتتسجل بعد تأكيد الموعد");
}

export async function addMeasurement(actor: Actor, id: string, m: { label: string; widthM: number; heightM: number; curtainType?: string; color?: string; notes?: string }) {
  const i = await load(id);
  assertCanMeasure(actor, i);
  await db.measurement.create({
    data: { inspectionId: id, label: m.label.trim(), widthM: m.widthM, heightM: m.heightM, curtainType: m.curtainType?.trim() || null, color: m.color?.trim() || null, notes: m.notes?.trim() || null },
  });
  await log(actor, id, "measurement-add", { note: `${m.label} ${m.widthM}×${m.heightM}` });
}

export async function deleteMeasurement(actor: Actor, id: string, measurementId: string) {
  const i = await load(id);
  assertCanMeasure(actor, i);
  const m = await db.measurement.findFirst({ where: { id: measurementId, inspectionId: id } });
  if (!m) return;
  await db.measurement.delete({ where: { id: measurementId } });
  await log(actor, id, "measurement-delete", { note: `${m.label} ${m.widthM}×${m.heightM}` });
}

export async function markFeePaid(actor: Actor, id: string) {
  if (!can(actor, "payment:record") && !can(actor, "inspection:create")) throw new WorkflowError("FORBIDDEN");
  const i = await load(id);
  if (i.feeWaived || Number(i.fee) <= 0) throw new WorkflowError("الطلب ده من غير رسوم");
  if (i.feePaid) return;
  await db.inspection.update({ where: { id }, data: { feePaid: true } });
  await log(actor, id, "fee-paid", { note: String(i.fee) });
}
