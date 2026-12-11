"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/services/auth.service";
import { markAllRead } from "@/services/notification.service";
import type { FormState } from "@/lib/form";

export async function markAllReadAction(_: FormState, __: FormData): Promise<FormState> {
  const u = await getCurrentUser();
  if (!u) return { error: "سجّل دخول تاني" };
  await markAllRead(u.id);
  revalidatePath("/", "layout");
  return { ok: "كله اتعلّم مقروء" };
}
