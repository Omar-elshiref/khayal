"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import { parseNum } from "@/lib/num";
import * as svc from "@/services/fabric.service";
import type { FormState } from "@/lib/form";

const price = (msg: string) => z.preprocess(parseNum, z.number({ invalid_type_error: msg }).min(0, msg).max(1_000_000, msg));
const schema = z.object({
  code: z.string().trim().min(1, "اكتب كود القماش"),
  name: z.string().trim().min(1, "اكتب اسم القماش"),
  curtainType: z.string().trim().min(1, "اكتب نوع الستارة"),
  color: z.string().optional(), category: z.string().optional(),
  pricePerM2: price("سعر البيع مش صحيح"), costPerM2: price("سعر التكلفة مش صحيح"),
});

async function actor(): Promise<Actor> {
  const u = await getCurrentUser();
  if (!u) throw new Error("FORBIDDEN");
  return asActor(u);
}
function fail(e: unknown): FormState {
  if (e instanceof svc.FabricError) return { error: e.message };
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  if (e instanceof Error && e.message === "FORBIDDEN") return { error: "مش مسموح لك بالعملية دي" };
  throw e;
}

export async function createFabricAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try { id = (await svc.createFabric(await actor(), { ...schema.parse(Object.fromEntries(fd)), available: fd.get("available") === "on" })).id; }
  catch (e) { return fail(e); }
  revalidatePath("/catalog");
  redirect(`/catalog/${id}`);
}

export async function updateFabricAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try { await svc.updateFabric(await actor(), id, { ...schema.parse(Object.fromEntries(fd)), available: fd.get("available") === "on" }); }
  catch (e) { return fail(e); }
  revalidatePath("/catalog");
  return { ok: "اتحفظ" };
}
