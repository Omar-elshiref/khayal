"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/services/auth.service";
import { asActor, type Actor } from "@/lib/actor";
import { WorkflowError } from "@/lib/workflow";
import { parseNum } from "@/lib/num";
import { cairoLocalToDate } from "@/lib/time";
import * as svc from "@/services/quotation.service";
import type { FormState } from "@/lib/form";

const money = (msg: string) => z.preprocess(v => (v === "" || v == null ? 0 : parseNum(v)), z.number({ invalid_type_error: msg }).min(0, msg).max(10_000_000, msg));
const discount = (kind: string, value: string) =>
  z.object({ [kind]: z.enum(["NONE", "FIXED", "PERCENT"]), [value]: money("قيمة الخصم مش صحيحة") });

const line = z.object({
  room: z.string().trim().min(1, "اكتب اسم الغرفة لكل ستارة"),
  fabricCode: z.string().trim().min(1, "اكتب كود القماش لكل ستارة"),
  curtainType: z.string().trim().min(1, "اكتب نوع الستارة لكل ستارة"),
  color: z.string().optional(),
  widthM: z.preprocess(parseNum, z.number({ invalid_type_error: "العرض لازم يكون رقم" }).positive("العرض لازم يكون أكبر من صفر").max(30, "العرض كبير أوي، راجعه")),
  heightM: z.preprocess(parseNum, z.number({ invalid_type_error: "الارتفاع لازم يكون رقم" }).positive("الارتفاع لازم يكون أكبر من صفر").max(10, "الارتفاع كبير أوي، راجعه")),
  quantity: z.preprocess(parseNum, z.number({ invalid_type_error: "الكمية لازم تكون رقم" }).int("الكمية لازم تكون رقم صحيح").min(1, "الكمية 1 على الأقل").max(100)),
  pricePerM2: z.preprocess(parseNum, z.number({ invalid_type_error: "اكتب سعر المتر لكل ستارة" }).positive("اكتب سعر المتر لكل ستارة").max(1_000_000)),
}).and(discount("discountType", "discountValue"));

const payload = z.object({
  customerId: z.string().optional(), inspectionId: z.string().nullish(),
  validUntil: z.preprocess(v => (v === "" ? undefined : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "تاريخ الصلاحية مش صحيح").optional()),
  lines: z.array(line).min(1, "أضف ستارة واحدة على الأقل").max(100),
  installationCost: money("تكلفة التركيب مش صحيحة"), installationFree: z.boolean(),
  accessoriesCost: money("تكلفة الإكسسوارات مش صحيحة"), transportCost: money("تكلفة النقل مش صحيحة"), otherCosts: money("المصروفات الإضافية مش صحيحة"),
}).and(discount("orderDiscountType", "orderDiscountValue"));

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
async function run(id: string, ok: string, fn: (a: Actor) => Promise<unknown>): Promise<FormState> {
  try { await fn(await actor()); } catch (e) { return fail(e); }
  revalidatePath(`/quotations/${id}`); revalidatePath("/quotations");
  return { ok };
}

export async function saveQuotationAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  let savedId: string;
  try {
    const raw = JSON.parse(String(fd.get("payload") ?? "{}"));
    const kind = z.enum(["CURTAINS", "MAINTENANCE", "ACCESSORY"]).parse(raw.kind ?? "CURTAINS");
    if (kind !== "CURTAINS" && Array.isArray(raw.lines)) {
      // priced per item: no dimensions, and the code / description are optional
      raw.lines = raw.lines.map((l: any) => ({ ...l, widthM: "1", heightM: "1", fabricCode: String(l.fabricCode ?? "").trim() || "—", curtainType: String(l.curtainType ?? "").trim() || "—" }));
    }
    const p: any = payload.parse(raw);
    savedId = await svc.saveQuotation(await actor(), {
      kind, customerId: p.customerId ?? "", inspectionId: p.inspectionId ?? null,
      validUntil: p.validUntil ? cairoLocalToDate(`${p.validUntil}T23:59`) : null,
      lines: p.lines.map((l: any) => ({ room: l.room, fabricCode: l.fabricCode, curtainType: l.curtainType, color: l.color, widthM: l.widthM, heightM: l.heightM, quantity: l.quantity, pricePerM2: l.pricePerM2, discount: { type: l.discountType, value: l.discountValue } })),
      installationCost: p.installationCost, installationFree: p.installationFree, accessoriesCost: p.accessoriesCost, transportCost: p.transportCost, otherCosts: p.otherCosts,
      orderDiscount: { type: p.orderDiscountType, value: p.orderDiscountValue },
    }, id === "new" ? undefined : id);
  } catch (e) { return fail(e); }
  revalidatePath("/quotations");
  redirect(`/quotations/${savedId}`);
}

export async function submitAction(id: string, _: FormState, __: FormData) {
  return run(id, "اتبعت للحسابات", a => svc.submitForReview(a, id));
}
export async function sendAction(id: string, _: FormState, __: FormData) {
  return run(id, "اتسجّل إنه اتبعت للعميل", a => svc.sendToCustomer(a, id));
}

export async function reviewAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتسجّل القرار", a => {
    const d = z.enum(["APPROVED", "REJECTED", "CHANGES_REQUESTED"], { errorMap: () => ({ message: "اختار القرار" }) }).parse(fd.get("decision"));
    return svc.review(a, id, d, String(fd.get("reason") ?? ""));
  });
}

export async function customerDecisionAction(id: string, _: FormState, fd: FormData) {
  return run(id, "اتسجّل قرار العميل", a => {
    const d = z.enum(["APPROVED", "CHANGES_REQUESTED", "REJECTED", "NO_RESPONSE"], { errorMap: () => ({ message: "اختار قرار العميل" }) }).parse(fd.get("decision"));
    return svc.recordCustomerDecision(a, id, d, String(fd.get("via") ?? ""), String(fd.get("reason") ?? ""));
  });
}

export async function newVersionAction(id: string, _: FormState, fd: FormData): Promise<FormState> {
  let nid: string;
  try { nid = await svc.newVersion(await actor(), id, String(fd.get("changeNote") ?? "")); } catch (e) { return fail(e); }
  revalidatePath("/quotations");
  redirect(`/quotations/${nid}/edit`);
}

export async function convertAction(id: string, _: FormState, __: FormData) {
  return run(id, "اتحول لأوردر تنفيذي", a => svc.convertToOrder(a, id));
}
