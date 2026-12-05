"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import { WorkflowError } from "@/lib/workflow";
import { cairoLocalToDate } from "@/lib/time";
import { parseNum } from "@/lib/num";
import * as svc from "@/services/inspection.service";
import type { FormState } from "@/lib/form";

const dt = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "اختار التاريخ والوقت");
const num = (msg: string, max: number) =>
  z.preprocess(parseNum, z.number({ invalid_type_error: msg }).positive(msg).max(max, msg));

async function actor(): Promise<Actor> {
  const u = await getCurrentUser();
  if (!u) throw new WorkflowError("FORBIDDEN");
  return asActor(u);
}

function fail(e: unknown): FormState {
  if (e instanceof WorkflowError) return { error: e.message === "FORBIDDEN" ? "مش مسموح لك بالعملية دي" : e.message };
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  if (e instanceof Error && e.message === "FORBIDDEN") return { error: "مش مسموح لك بالعملية دي" };
  throw e;
}

async function run(id: string, ok: string, fn: (a: Actor) => Promise<unknown>): Promise<FormState> {
  try { await fn(await actor()); } catch (e) { return fail(e); }
  revalidatePath(`/inspections/${id}`);
  revalidatePath("/inspections");
  return { ok };
}

export async function createInspectionAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const d = z.object({
      customerId: z.string().min(1, "اختار العميل"),
      type: z.enum(["INSPECTION", "MEASUREMENT"]),
      scheduledAt: z.preprocess(v => (v === "" ? undefined : v), dt.optional()),
      fee: z.preprocess(v => (v === "" ? 0 : parseNum(v)), z.number({ invalid_type_error: "سعر المعاينة مش صحيح" }).min(0, "سعر المعاينة مش صحيح")),
      technicianId: z.preprocess(v => (v === "" ? undefined : v), z.string().optional()),
      notes: z.string().optional(),
    }).parse(Object.fromEntries(fd));
    const i = await svc.createInspection(await actor(), {
      ...d, feeWaived: fd.get("feeWaived") === "on",
      scheduledAt: d.scheduledAt ? cairoLocalToDate(d.scheduledAt) : null,
    });
    id = i.id;
  } catch (e) { return fail(e); }
  revalidatePath("/inspections");
  redirect(`/inspections/${id}`);
}

export async function scheduleAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتحدد الموعد", async a => svc.schedule(a, id, cairoLocalToDate(dt.parse(fd.get("scheduledAt")))));
}

export async function assignAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتسند للفني", a => svc.assignTechnician(a, id, z.string().min(1, "اختار الفني").parse(fd.get("technicianId"))));
}

export async function transitionAction(id: string, to: Parameters<typeof svc.transition>[2], _: FormState, fd: FormData) {
  return run(id, "اتحدّثت الحالة", a => svc.transition(a, id, to, String(fd.get("reason") ?? "")));
}

export async function addMeasurementAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتسجّل المقاس", a => {
    const m = z.object({
      label: z.string().trim().min(1, "اكتب اسم الغرفة أو الشباك"),
      widthM: num("العرض مش صحيح (بالمتر)", 30),
      heightM: num("الارتفاع مش صحيح (بالمتر)", 10),
      notes: z.string().optional(),
    }).parse(Object.fromEntries(fd));
    return svc.addMeasurement(a, id, m);
  });
}

export async function deleteMeasurementAction(id: string, measurementId: string, _: FormState, __: FormData) {
  return run(id, "اتمسح", a => svc.deleteMeasurement(a, id, measurementId));
}

export async function markFeePaidAction(id: string, _: FormState, __: FormData) {
  return run(id, "اتسجّل الدفع", a => svc.markFeePaid(a, id));
}
