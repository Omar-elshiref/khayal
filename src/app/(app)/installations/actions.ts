"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import { WorkflowError } from "@/lib/workflow";
import { cairoLocalToDate } from "@/lib/time";
import * as svc from "@/services/installation.service";
import type { FormState } from "@/lib/form";

const dt = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "اختار التاريخ والوقت");

async function actor(): Promise<Actor> {
  const u = await getCurrentUser();
  if (!u) throw new WorkflowError("FORBIDDEN");
  return asActor(u);
}
function fail(e: unknown): FormState {
  if (e instanceof WorkflowError || (e instanceof Error && e.message === "FORBIDDEN"))
    return { error: e.message === "FORBIDDEN" ? "مش مسموح لك بالعملية دي" : e.message };
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  throw e;
}
async function run(id: string, ok: string, fn: (a: Actor) => Promise<unknown>): Promise<FormState> {
  try { await fn(await actor()); } catch (e) { return fail(e); }
  revalidatePath(`/installations/${id}`); revalidatePath("/installations"); revalidatePath("/orders");
  return { ok };
}

export async function createInstallationAction(orderId: string, _: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try {
    const d = z.object({
      scheduledAt: z.preprocess(v => (v === "" ? undefined : v), dt.optional()),
      technicianId: z.preprocess(v => (v === "" ? undefined : v), z.string().optional()),
      notes: z.string().optional(),
    }).parse(Object.fromEntries(fd));
    id = (await svc.createInstallation(await actor(), { orderId, ...d, scheduledAt: d.scheduledAt ? cairoLocalToDate(d.scheduledAt) : null })).id;
  } catch (e) { return fail(e); }
  revalidatePath(`/orders/${orderId}`); revalidatePath("/installations");
  redirect(`/installations/${id}`);
}

export async function scheduleInstallAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتحدد الموعد", a => svc.schedule(a, id, cairoLocalToDate(dt.parse(fd.get("scheduledAt")))));
}
export async function assignInstallAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتسند للفني", a => svc.assignTechnician(a, id, z.string().min(1, "اختار الفني").parse(fd.get("technicianId"))));
}
export async function transitionInstallAction(id: string, to: Parameters<typeof svc.transition>[2], _: FormState, fd: FormData) {
  return run(id, "اتحدّثت الحالة", a => svc.transition(a, id, to, String(fd.get("reason") ?? ""), String(fd.get("notes") ?? "")));
}
