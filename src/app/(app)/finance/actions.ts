"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import { WorkflowError } from "@/lib/workflow";
import { parseNum } from "@/lib/num";
import { PAYMENT_METHODS } from "@/lib/labels";
import * as svc from "@/services/finance.service";
import type { FormState } from "@/lib/form";

const amount = z.preprocess(parseNum, z.number({ invalid_type_error: "اكتب المبلغ بالأرقام" }).positive("اكتب مبلغ أكبر من صفر").max(100_000_000));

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
async function run(orderId: string, ok: string, fn: (a: Actor) => Promise<unknown>): Promise<FormState> {
  try { await fn(await actor()); } catch (e) { return fail(e); }
  revalidatePath(`/orders/${orderId}`); revalidatePath("/orders"); revalidatePath("/finance"); revalidatePath("/warranties");
  return { ok };
}

export async function recordPaymentAction(orderId: string, _: FormState, fd: FormData) {
  return run(orderId, "اتسجّلت الدفعة", a => {
    const d = z.object({
      kind: z.enum(["DEPOSIT", "INSTALLMENT", "FINAL"]), amount,
      method: z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: "اختار طريقة الدفع" }) }),
    }).parse(Object.fromEntries(fd));
    return svc.recordPayment(a, orderId, d);
  });
}

export async function recordExpenseAction(orderId: string, _: FormState, fd: FormData) {
  return run(orderId, "اتسجّل المصروف", a => {
    const d = z.object({ kind: z.enum(["INSTALLATION", "TRANSPORT", "OTHER"]), amount, note: z.string().optional() }).parse(Object.fromEntries(fd));
    return svc.recordExpense(a, orderId, d);
  });
}

export async function closeOrderAction(orderId: string, _: FormState, fd: FormData) {
  return run(orderId, "الأوردر اتقفل وبدأ الضمان", a => svc.closeOrder(a, orderId, String(fd.get("exceptionReason") ?? "")));
}

export async function createTicketAction(orderId: string, _: FormState, fd: FormData) {
  return run(orderId, "اتسجّل الطلب", a => {
    const d = z.object({ kind: z.enum(["MAINTENANCE", "COMPLAINT"]), details: z.string().trim().min(3, "اكتب التفاصيل") }).parse(Object.fromEntries(fd));
    return svc.createTicket(a, orderId, d);
  });
}

export async function closeTicketAction(orderId: string, ticketId: string, _: FormState, __: FormData) {
  return run(orderId, "اتقفل", a => svc.closeTicket(a, ticketId));
}

export async function confirmPaymentAction(orderId: string, paymentId: string, _: FormState, __: FormData) {
  return run(orderId, "اتأكد استلام الدفعة", a => svc.confirmPayment(a, paymentId));
}
