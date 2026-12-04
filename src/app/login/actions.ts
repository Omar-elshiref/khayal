"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authenticate } from "@/services/auth.service";
import { createSession, destroySession } from "@/lib/session";

const schema = z.object({
  email: z.string().email("اكتب إيميل صحيح"),
  password: z.string().min(1, "اكتب كلمة السر"),
});

export type LoginState = { error?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const user = await authenticate(parsed.data.email, parsed.data.password);
  if (!user) return { error: "الإيميل أو كلمة السر غلط" };

  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
