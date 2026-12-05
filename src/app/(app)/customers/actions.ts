"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { requirePermission } from "@/lib/rbac";
import { normalizePhone, isValidPhone } from "@/lib/phone";
import * as customers from "@/services/customer.service";
import type { FormState } from "@/lib/form";

const optional = (s: z.ZodTypeAny) => z.preprocess(v => (v === "" ? undefined : v), s.optional());

const schema = z.object({
  name: z.string().trim().min(2, "اكتب اسم العميل"),
  phone: z.string().refine(v => isValidPhone(normalizePhone(v)), "رقم الموبايل مش صحيح"),
  phone2: z.preprocess(v => (v === "" ? undefined : v), z.string().refine(v => isValidPhone(normalizePhone(v)), "الرقم الإضافي مش صحيح").optional()),
  address: z.string().trim().min(5, "اكتب العنوان بالتفصيل"),
  mapUrl: optional(z.string().url("رابط الخريطة مش صحيح").refine(v => /^https?:\/\//.test(v), "الرابط لازم يبدأ بـ http")),
  notes: optional(z.string()),
});

async function actor() {
  const u = await getCurrentUser();
  requirePermission(u as any, "customer:manage");
  return u!;
}

function fail(e: unknown): FormState {
  if (e instanceof customers.CustomerError)
    return { error: e.message, link: e.existingId ? { href: `/customers/${e.existingId}`, label: "افتح ملف العميل" } : undefined };
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  throw e;
}

export async function createCustomerAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  let id: string;
  try {
    id = (await customers.createCustomer(me.id, schema.parse(Object.fromEntries(fd)))).id;
  } catch (e) { return fail(e); }
  revalidatePath("/customers");
  redirect(`/customers/${id}`);
}

export async function updateCustomerAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  try {
    await customers.updateCustomer(me.id, id, schema.parse(Object.fromEntries(fd)));
  } catch (e) { return fail(e); }
  revalidatePath(`/customers/${id}`);
  return { ok: "اتحفظ" };
}

export async function addNoteAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  const note = String(fd.get("note") ?? "").trim();
  if (note.length < 2) return { error: "اكتب الملاحظة" };
  await customers.addContactNote(me.id, id, note);
  revalidatePath(`/customers/${id}`);
  return { ok: "اتضافت" };
}
