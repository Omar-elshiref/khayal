"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { requirePermission, PERMISSIONS } from "@/lib/rbac";
import * as users from "@/services/user.service";

export type FormState = { error?: string; ok?: string };

const roles = ["ADMIN", "SALES", "ACCOUNTING", "PURCHASING", "TECHNICIAN"] as const;
const password = z.string().min(10, "كلمة السر لازم 10 حروف على الأقل");

async function actor() {
  const u = await getCurrentUser();
  requirePermission(u as any, "user:manage"); // server-side check, not just hidden buttons
  return u!;
}

function fail(e: unknown): FormState {
  if (e instanceof users.UserError) return { error: e.message };
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  throw e;
}

export async function createUserAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  try {
    const d = z.object({
      name: z.string().trim().min(2, "اكتب الاسم"),
      email: z.string().email("اكتب إيميل صحيح"),
      role: z.enum(roles),
      password,
    }).parse(Object.fromEntries(fd));
    await users.createUser(me.id, d);
  } catch (e) { return fail(e); }
  revalidatePath("/users");
  redirect("/users");
}

export async function updateUserAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  try {
    const d = z.object({
      name: z.string().trim().min(2, "اكتب الاسم"),
      role: z.enum(roles),
    }).parse(Object.fromEntries(fd));
    const choices: Record<string, string> = {};
    for (const p of PERMISSIONS) choices[p] = String(fd.get(`perm:${p}`) ?? "default");
    await users.updateUser(me.id, id, {
      ...d, active: fd.get("active") === "on", overrides: users.buildOverrides(choices),
    });
  } catch (e) { return fail(e); }
  revalidatePath("/users");
  return { ok: "اتحفظ" };
}

export async function resetPasswordAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  try {
    await users.resetPassword(me.id, id, password.parse(fd.get("password")));
  } catch (e) { return fail(e); }
  return { ok: "كلمة السر اتغيرت" };
}
