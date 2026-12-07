"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import * as svc from "@/services/supplier.service";
import type { FormState } from "@/lib/form";

const schema = z.object({
  name: z.string().trim().min(2, "اكتب اسم المورد"),
  phone: z.string().optional(), address: z.string().optional(), notes: z.string().optional(),
  rating: z.preprocess(v => (v === "" ? undefined : Number(v)), z.number().int().min(1, "التقييم من 1 لـ 5").max(5, "التقييم من 1 لـ 5").optional()),
});

async function actor(): Promise<Actor> {
  const u = await getCurrentUser();
  if (!u) throw new Error("FORBIDDEN");
  return asActor(u);
}
function fail(e: unknown): FormState {
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  if (e instanceof Error && e.message === "FORBIDDEN") return { error: "مش مسموح لك بالعملية دي" };
  throw e;
}

export async function createSupplierAction(_: FormState, fd: FormData): Promise<FormState> {
  let id: string;
  try { id = (await svc.createSupplier(await actor(), schema.parse(Object.fromEntries(fd)))).id; } catch (e) { return fail(e); }
  revalidatePath("/suppliers");
  redirect(`/suppliers/${id}`);
}

export async function updateSupplierAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  try { await svc.updateSupplier(await actor(), id, schema.parse(Object.fromEntries(fd))); } catch (e) { return fail(e); }
  revalidatePath("/suppliers");
  return { ok: "اتحفظ" };
}
