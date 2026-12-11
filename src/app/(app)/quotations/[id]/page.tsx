import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getQuotation } from "@/services/quotation.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { QUOTATION_STATUS, REQUEST_KIND_LABEL, type QuotationStatusKey } from "@/lib/labels";
import { egp, m2, idNum } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { PrintLink } from "@/components/print/PrintLink";
import { Badge } from "@/components/Badge";
import { SubmitButton, SendButton, ConvertButton, ReviewForm, CustomerDecisionForm, NewVersionForm } from "./Panels";

export const dynamic = "force-dynamic";

const st = (s: string | null | undefined) => (s && s in QUOTATION_STATUS ? QUOTATION_STATUS[s as QuotationStatusKey].label : s ?? "");
const DISC = { NONE: "", FIXED: "مبلغ", PERCENT: "%" } as const;

export default async function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "quotation:create") && !can(actor, "quotation:review")) redirect("/dashboard");
  const { id } = await params;
  const q = await getQuotation(id);
  if (!q) notFound();

  const S = q.status as QuotationStatusKey;
  const piece = q.kind !== "CURTAINS";
  const sales = can(actor, "quotation:create");
  const decide = can(actor, "quotation:customer-decision");
  const showCost = can(actor, "finance:view");
  const lastReason = [...q.approvals].reverse().find(a => a.reason);
  const expired = q.validUntil && q.validUntil < new Date() && !["CONVERTED", "SUPERSEDED"].includes(S);

  const describe = (a: (typeof q.activities)[number]) => {
    switch (a.action) {
      case "create": return "إنشاء مسودة العرض";
      case "update": return "تعديل المسودة";
      case "new-version": return `نسخة جديدة: ${a.note}`;
      case "superseded": return a.note ?? "اتحل محلها نسخة جديدة";
      case "transition": return `${st(a.fromState)} ← ${st(a.toState)}`;
      default: return a.action;
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">عرض سعر رقم {idNum(q.number)} — نسخة {q.version.toLocaleString("ar-EG")}</h1>
        <Badge {...QUOTATION_STATUS[S]} />
        <span className="text-sm opacity-70">{REQUEST_KIND_LABEL[q.kind]}</span>
        <PrintLink href={`/print/quotation/${q.id}`} label="عرض السعر" />
        {expired && <span className="text-danger text-sm">انتهت صلاحيته</span>}
      </div>
      <dl className="mt-5 grid gap-x-10 gap-y-2 sm:grid-cols-2 max-w-3xl">
        <div><dt className="text-sm opacity-60">العميل</dt><dd><Link className="underline" href={`/customers/${q.customer.id}`}>{q.customer.name}</Link> · <span dir="ltr">{q.customer.phone}</span></dd></div>
        <div><dt className="text-sm opacity-60">العنوان</dt><dd>{q.customer.address}</dd></div>
        <div><dt className="text-sm opacity-60">موظف المبيعات</dt><dd>{q.names[q.salesRepId] ?? "—"}</dd></div>
        <div><dt className="text-sm opacity-60">صالح لحد</dt><dd>{q.validUntil ? fmtDateTime.format(q.validUntil).split("،")[0] : "—"}</dd></div>
        {q.inspection && <div><dt className="text-sm opacity-60">المعاينة المرتبطة</dt><dd><Link className="underline" href={`/inspections/${q.inspection.id}`}>رقم {idNum(q.inspection.number)}</Link></dd></div>}
        {q.versions.length > 1 && (
          <div><dt className="text-sm opacity-60">النسخ</dt><dd className="flex flex-wrap gap-2">{q.versions.map(v => (
            <Link key={v.id} href={`/quotations/${v.id}`} className={v.id === q.id ? "font-semibold" : "underline"}>نسخة {v.version.toLocaleString("ar-EG")}</Link>
          ))}</dd></div>
        )}
        {q.changeNote && <div className="sm:col-span-2"><dt className="text-sm opacity-60">التعديلات في النسخة دي</dt><dd>{q.changeNote}</dd></div>}
        {q.customerDecisionVia && <div><dt className="text-sm opacity-60">تأكيد العميل</dt><dd>{q.customerDecisionVia}{q.customerDecisionAt ? ` · ${fmtDateTime.format(q.customerDecisionAt)}` : ""}</dd></div>}
        {q.order && <div><dt className="text-sm opacity-60">الأوردر</dt><dd><Link className="underline" href={`/orders/${q.order.id}`}>اتحول لأوردر رقم {idNum(q.order.number)}</Link></dd></div>}
      </dl>
      {lastReason && ["ACCOUNTING_REJECTED", "ACCOUNTING_CHANGES_REQUESTED"].includes(S) && (
        <p className="mt-4 rounded-md border p-3 max-w-3xl" style={{ borderColor: "var(--color-gold-500)" }}>ملاحظات الحسابات: {lastReason.reason}</p>
      )}

      <div className="mt-8 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right text-sm">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["#", "الغرفة", "الكود", "النوع", "اللون", "العرض", "الارتفاع", "الكمية", "المساحة", "سعر المتر", ...(showCost ? ["التكلفة"] : []), "الخصم", "الإجمالي"].map(h => <th key={h} className={`p-2.5 font-medium whitespace-nowrap ${piece && ["اللون", "العرض", "الارتفاع", "المساحة"].includes(h) ? "hidden" : ""}`}>{h}</th>)}
          </tr></thead>
          <tbody>
            {q.lines.map(l => (
              <tr key={l.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-2.5">{l.position.toLocaleString("ar-EG")}</td><td className="p-2.5">{l.room}</td>
                <td className="p-2.5" dir="ltr">{l.fabricCode}</td><td className="p-2.5">{l.curtainType}</td><td className={`p-2.5 ${piece ? "hidden" : ""}`}>{l.color}</td>
                <td className={`p-2.5 ${piece ? "hidden" : ""}`}>{Number(l.widthM).toLocaleString("ar-EG")}</td><td className={`p-2.5 ${piece ? "hidden" : ""}`}>{Number(l.heightM).toLocaleString("ar-EG")}</td>
                <td className="p-2.5">{l.quantity.toLocaleString("ar-EG")}</td><td className={`p-2.5 ${piece ? "hidden" : ""}`}>{m2(Number(l.areaM2))}</td>
                <td className="p-2.5">{egp(Number(l.pricePerM2))}</td>
                {showCost && <td className="p-2.5">{egp(Number(l.costPerM2))}</td>}
                <td className="p-2.5">{l.discountType === "NONE" ? "—" : `${Number(l.discountValue).toLocaleString("ar-EG")} ${DISC[l.discountType]}`}</td>
                <td className="p-2.5 font-medium">{egp(Number(l.lineTotal))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-y-1.5 max-w-sm">
        <dt>عدد الستائر</dt><dd>{(q.totalCurtains ?? 0).toLocaleString("ar-EG")}</dd>
        {!piece && <><dt>إجمالي المساحة</dt><dd>{m2(Number(q.totalAreaM2 ?? 0))}</dd></>}
        <dt>قيمة الأقمشة</dt><dd>{egp(Number(q.fabricsTotal ?? 0))}</dd>
        <dt>التركيب</dt><dd>{q.installationFree ? "مجاني" : egp(Number(q.installationCost))}</dd>
        <dt>الإضافات (إجمالي)</dt><dd>{egp(Number(q.extrasTotal ?? 0))}</dd>
        <dt>الخصومات</dt><dd>{egp(Number(q.discountsTotal ?? 0))}</dd>
        {Number(q.inspectionCredit) > 0 && (<><dt>خصم سعر المعاينة</dt><dd>{egp(Number(q.inspectionCredit))}</dd></>)}
        <dt className="font-semibold">الإجمالي النهائي</dt><dd className="font-semibold text-lg">{egp(Number(q.grandTotal ?? 0))}</dd>
      </dl>

      <section className="mt-10 grid gap-8">
        {S === "DRAFT" && sales && (
          <div className="flex flex-wrap items-start gap-4">
            <Link href={`/quotations/${q.id}/edit`} className="rounded-md border border-brown-900 px-4 py-2">تعديل المسودة</Link>
            <SubmitButton id={q.id} />
          </div>
        )}
        {S === "PENDING_ACCOUNTING" && can(actor, "quotation:review") && <div><h2 className="font-medium mb-3">مراجعة الحسابات</h2><ReviewForm id={q.id} /></div>}
        {S === "ACCOUNTING_APPROVED" && decide && <SendButton id={q.id} />}
        {(S === "SENT_TO_CUSTOMER" || S === "NO_RESPONSE") && decide && <div><h2 className="font-medium mb-3">قرار العميل</h2><CustomerDecisionForm id={q.id} canNoResponse={S === "SENT_TO_CUSTOMER"} /></div>}
        {S === "CUSTOMER_APPROVED" && can(actor, "order:convert") && <ConvertButton id={q.id} />}
        {["ACCOUNTING_REJECTED", "ACCOUNTING_CHANGES_REQUESTED", "CUSTOMER_CHANGES_REQUESTED"].includes(S) && sales && (
          <div><h2 className="font-medium mb-3">نسخة جديدة</h2><NewVersionForm id={q.id} /></div>
        )}
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className="font-medium mb-3">سجل الحركة</h2>
        <ol className="grid gap-3 border-s ps-5" style={{ borderColor: "var(--color-gold-500)" }}>
          {q.activities.map(a => (
            <li key={a.id}>
              <p>{describe(a)}</p>
              {a.reason && <p className="text-sm opacity-80">السبب: {a.reason}</p>}
              <p className="text-sm opacity-60">{q.names[a.userId] ?? "—"} · {fmtDateTime.format(a.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
