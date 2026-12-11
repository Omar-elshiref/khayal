import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { getQuotation } from "@/services/quotation.service";
import { QUOTATION_STATUS } from "@/lib/labels";
import { QUOTATION_TERMS } from "@/lib/company";
import { fmtDate } from "@/lib/time";
import { egp, m2, idNum } from "@/lib/format";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, LinesTable, Terms, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintQuotation({ params }: { params: Promise<{ id: string }> }) {
  await printGuard(["quotation:create", "quotation:review"]);
  const { id } = await params;
  const q = await getQuotation(id);
  if (!q) notFound();
  const c = q.customer;
  const extras: [string, number][] = [
    ["التركيب", q.installationFree ? 0 : Number(q.installationCost)], ["الموصلات والإكسسوارات", Number(q.accessoriesCost)],
    ["النقل", Number(q.transportCost)], ["مصروفات إضافية", Number(q.otherCosts)],
  ];
  return (
    <PrintShell title="عرض سعر" number={`${idNum(q.number)} / نسخة ${q.version.toLocaleString("ar-EG")}`} date={fmtDate.format(q.createdAt)}>
      <h2>بيانات العميل</h2>
      <Kv items={[["الاسم", c.name], ["الموبايل", <span dir="ltr">{c.phone}</span>], ["العنوان", c.address], ["صالح لحد", q.validUntil ? fmtDate.format(q.validUntil) : null], ["مسؤول المبيعات", q.names[q.salesRepId]], ["الحالة", QUOTATION_STATUS[q.status].label]]} />
      <h2>تفاصيل الستائر</h2>
      <LinesTable lines={q.lines} prices simple={q.kind !== "CURTAINS"} />
      <table className="totals keep">
        <tbody>
          <tr><td>عدد الستائر</td><td>{(q.totalCurtains ?? 0).toLocaleString("ar-EG")}</td></tr>
          {q.kind === "CURTAINS" && <tr><td>إجمالي المساحة</td><td>{m2(Number(q.totalAreaM2 ?? 0))}</td></tr>}
          <tr><td>قيمة الأقمشة (بعد خصم الستائر)</td><td>{egp(Number(q.fabricsTotal ?? 0))}</td></tr>
          {extras.map(([k, v]) => <tr key={k}><td>{k}{k === "التركيب" && q.installationFree ? " (مجاني)" : ""}</td><td>{egp(v)}</td></tr>)}
          {Number(q.discountsTotal) > 0 && <tr><td>إجمالي الخصومات</td><td>{egp(Number(q.discountsTotal))}</td></tr>}
          {Number(q.inspectionCredit) > 0 && <tr><td>خصم سعر المعاينة</td><td>{egp(Number(q.inspectionCredit))}</td></tr>}
          <tr className="grand"><td>الإجمالي النهائي</td><td>{egp(Number(q.grandTotal ?? 0))}</td></tr>
        </tbody>
      </table>
      <h2>شروط العرض</h2>
      <Terms items={QUOTATION_TERMS} />
      <Signatures labels={["مسؤول المبيعات", "موافقة العميل"]} />
    </PrintShell>
  );
}
