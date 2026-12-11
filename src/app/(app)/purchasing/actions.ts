"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import { WorkflowError } from "@/lib/workflow";
import { parseNum } from "@/lib/num";
import { cairoLocalToDate } from "@/lib/time";
import * as svc from "@/services/purchase.service";
import * as orders from "@/services/order.service";
import type { FormState } from "@/lib/form";

const item = z.object({
  fabricCode: z.string().trim().min(1, "اكتب كود القماش لكل صنف"),
  curtainType: z.string().trim().min(1, "اكتب نوع الستارة لكل صنف"),
  widthM: z.preprocess(parseNum, z.number({ invalid_type_error: "العرض لازم يكون رقم" }).positive("العرض لازم يكون أكبر من صفر").max(30)),
  heightM: z.preprocess(parseNum, z.number({ invalid_type_error: "الارتفاع لازم يكون رقم" }).positive("الارتفاع لازم يكون أكبر من صفر").max(10)),
  quantity: z.preprocess(parseNum, z.number({ invalid_type_error: "الكمية لازم تكون رقم" }).int("الكمية لازم تكون رقم صحيح").min(1, "الكمية 1 على الأقل").max(1000)),
  unitCost: z.preprocess(parseNum, z.number({ invalid_type_error: "اكتب تكلفة الشراء لكل صنف" }).positive("اكتب تكلفة الشراء لكل صنف").max(10_000_000)),
});
const payload = z.object({
  orderId: z.string().optional(),
  supplierId: z.preprocess(v => (v === "" ? undefined : v), z.string().optional()),
  expectedDelivery: z.preprocess(v => (v === "" ? undefined : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ التسليم مش صحيح").optional()),
  notes: z.string().optional(),
  items: z.array(item).min(1, "أضف صنف واحد على الأقل").max(200),
});

async function actor(): Promise<Actor> {
  const u = await getCurrentUser();
  if (!u) throw new WorkflowError("FORBIDDEN");
  return asActor(u);
}
function fail(e: unknown): FormState {
  if (e instanceof WorkflowError || (e instanceof Error && e.message === "FORBIDDEN"))
    return { error: e.message === "FORBIDDEN" ? "مش مسموح لك بالعملية دي" : e.message };
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  if (e instanceof SyntaxError) return { error: "البيانات مش مفهومة، جرّب تاني" };
  throw e;
}
async function run(paths: string[], ok: string, fn: (a: Actor) => Promise<unknown>): Promise<FormState> {
  try { await fn(await actor()); } catch (e) { return fail(e); }
  for (const p of paths) revalidatePath(p);
  return { ok };
}

export async function savePurchaseAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  let savedId: string;
  try {
    const p = payload.parse(JSON.parse(String(fd.get("payload") ?? "{}")));
    savedId = await svc.savePurchaseOrder(await actor(), {
      orderId: p.orderId ?? "", supplierId: p.supplierId ?? null, notes: p.notes,
      expectedDelivery: p.expectedDelivery ? cairoLocalToDate(`${p.expectedDelivery}T12:00`) : null,
      items: p.items,
    }, id === "new" ? undefined : id);
  } catch (e) { return fail(e); }
  revalidatePath("/purchasing");
  redirect(`/purchasing/${savedId}`);
}

export async function transitionPurchaseAction(id: string, to: Parameters<typeof svc.transitionPO>[2], _: FormState, fd: FormData) {
  return run([`/purchasing/${id}`, "/purchasing", "/orders"], "اتحدّثت الحالة", a => svc.transitionPO(a, id, to, String(fd.get("reason") ?? "")));
}

export async function reviewPurchaseAction(id: string, _: FormState, fd: FormData) {
  return run([`/purchasing/${id}`, "/purchasing", "/orders"], "اتسجّل القرار", a => {
    const d = z.enum(["APPROVED", "REJECTED", "CHANGES_REQUESTED"], { errorMap: () => ({ message: "اختار القرار" }) }).parse(fd.get("decision"));
    return svc.transitionPO(a, id, d, String(fd.get("reason") ?? ""));
  });
}

export async function placeSupplierOrderAction(id: string, _: FormState, fd: FormData) {
  return run([`/purchasing/${id}`, "/purchasing", "/orders"], "اتسجّل رقم أوردر المورد", a => {
    const d = z.object({
      supplierId: z.string().min(1, "اختار المورد"),
      supplierOrderNo: z.string().trim().min(1, "اكتب رقم الأوردر عند المورد").max(60),
    }).parse(Object.fromEntries(fd));
    return svc.placeSupplierOrder(a, id, d);
  });
}

export async function cancelOrderAction(orderId: string, _: FormState, fd: FormData) {
  return run([`/orders/${orderId}`, "/orders", "/purchasing"], "اتلغى الأوردر", a => orders.cancelOrder(a, orderId, String(fd.get("reason") ?? "")));
}
