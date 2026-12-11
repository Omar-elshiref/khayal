import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { db } from "@/lib/db";
import { getOrder } from "@/services/order.service";
import { orderFinancials } from "@/services/finance.service";
import { warrantyTerms } from "@/lib/company";
import { REQUEST_KIND_LABEL, PAYMENT_KIND } from "@/lib/labels";
import { fmtDate } from "@/lib/time";
import { egp, m2 } from "@/lib/format";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, LinesTable, Terms } from "@/components/print/parts";

export const dynamic = "force-dynamic";

// Customer-facing: selling side only. No supplier prices or costs ever appear here.
export default async function PrintInvoice({ params }: { params: Promise<{ id: string }> }) {
  await printGuard(["order:convert", "finance:view", "payment:record"]);
  const { id } = await params;
  const o = await getOrder(id);
  const f = await orderFinancials(id);
  if (!o || !f) notFound();
  const q = o.quotation;
  const inst = await db.installation.findFirst({ where: { orderId: id, status: "DONE" }, orderBy: { finishedAt: "desc" } });
  const c = o.customer;
  const piece = o.kind !== "CURTAINS";
  const extras: [string, number][] = [
    ["التركيب", q.installationFree ? 0 : Number(q.installationCost)], ["الموصلات والإكسسوارات", Number(q.accessoriesCost)],
    ["النقل", Number(q.transportCost)], ["مصروفات إضافية", Number(q.otherCosts)],
  ];
  return (
    <PrintShell title="فاتورة بيع" number={`F-${o.number}`} date={fmtDate.format(o.closedAt ?? new Date())}>
      <h2>بيانات العميل</h2>
      <Kv items={[["الاسم", c.name], ["الموبايل", <span dir="ltr">{c.phone}</span>], ["العنوان", c.address]]} />
      <h2>بيانات الفاتورة</h2>
      <Kv items={[
        ["رقم الأوردر", o.number.toLocaleString("ar-EG", { useGrouping: false })], ["النوع", REQUEST_KIND_LABEL[o.kind]],
        ["تاريخ التركيب", inst?.finishedAt ? fmtDate.format(inst.finishedAt) : "لم يتم التركيب بعد"],
        ["عرض السعر", `رقم ${q.number.toLocaleString("ar-EG", { useGrouping: false })} / نسخة ${q.version.toLocaleString("ar-EG")}`],
      ]} />
      {o.status !== "COMPLETED" && <p className="note">الأوردر لسه مفتوح. الفاتورة النهائية بتصدر بعد التركيب والتحصيل وإغلاق الأوردر.</p>}
      <h2>التفاصيل</h2>
      <LinesTable lines={q.lines} prices simple={piece} />
      <table className="totals keep">
        <tbody>
          {!piece && <tr><td>إجمالي المساحة</td><td>{m2(Number(q.totalAreaM2 ?? 0))}</td></tr>}
          <tr><td>قيمة البنود (بعد الخصم)</td><td>{egp(Number(q.fabricsTotal ?? 0))}</td></tr>
          {extras.map(([k, v]) => <tr key={k}><td>{k}{k === "التركيب" && q.installationFree ? " (مجاني)" : ""}</td><td>{egp(v)}</td></tr>)}
          {Number(q.discountsTotal) > 0 && <tr><td>إجمالي الخصومات</td><td>{egp(Number(q.discountsTotal))}</td></tr>}
          {Number(q.inspectionCredit) > 0 && <tr><td>خصم سعر المعاينة</td><td>{egp(Number(q.inspectionCredit))}</td></tr>}
          <tr className="grand"><td>الإجمالي النهائي</td><td>{egp(f.total)}</td></tr>
          <tr><td>المدفوع</td><td>{egp(f.paid)}</td></tr>
          <tr className="grand"><td>المتبقي</td><td>{egp(f.remaining)}</td></tr>
        </tbody>
      </table>
      {f.payments.length > 0 && (
        <>
          <h2>المدفوعات</h2>
          <table>
            <thead><tr><th>إيصال</th><th>النوع</th><th>الطريقة</th><th>التاريخ</th><th className="num">المبلغ</th></tr></thead>
            <tbody>{f.payments.map(p => <tr key={p.id}><td>{p.receiptNo.toLocaleString("ar-EG", { useGrouping: false })}</td><td>{PAYMENT_KIND[p.kind]}</td><td>{p.method}</td><td>{fmtDate.format(p.paidAt)}</td><td className="num">{egp(p.amount)}</td></tr>)}</tbody>
          </table>
        </>
      )}
      <h2>شروط الضمان</h2>
      <Terms items={warrantyTerms(o.number)} />
    </PrintShell>
  );
}
