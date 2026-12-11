import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { can } from "@/lib/rbac";
import { getOrder } from "@/services/order.service";
import { ORDER_STATUS } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { egp, m2, idNum } from "@/lib/format";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, LinesTable, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintOrder({ params }: { params: Promise<{ id: string }> }) {
  const actor = await printGuard(["order:convert", "purchase:create", "purchase:review", "finance:view", "installation:schedule"]);
  const prices = can(actor, "order:convert") || can(actor, "finance:view");
  const { id } = await params;
  const o = await getOrder(id);
  if (!o) notFound();
  const c = o.customer;
  return (
    <PrintShell title="أوردر تنفيذي" number={o.number} date={fmtDate.format(o.approvedAt)}>
      <h2>بيانات العميل</h2>
      <Kv items={[["الاسم", c.name], ["الموبايل", <span dir="ltr">{c.phone}</span>], ["رقم إضافي", c.phone2 ? <span dir="ltr">{c.phone2}</span> : null], ["العنوان", c.address]]} />
      <h2>بيانات الأوردر</h2>
      <Kv items={[
        ["الحالة", ORDER_STATUS[o.status].label], ["موافقة العميل", `${fmtDateTime.format(o.approvedAt)}${o.approvalVia ? ` — ${o.approvalVia}` : ""}`],
        ["عرض السعر المعتمد", `رقم ${idNum(o.quotation.number)} / نسخة ${o.quotation.version.toLocaleString("ar-EG")}`],
        ["مسؤول المبيعات", o.names[o.salesRepId]], ["قيمة الأوردر", prices ? egp(Number(o.totalPrice)) : null],
      ]} />
      <h2>الستائر ({(o.quotation.totalCurtains ?? 0).toLocaleString("ar-EG")} — {m2(Number(o.quotation.totalAreaM2 ?? 0))})</h2>
      <LinesTable lines={o.quotation.lines} prices={prices} simple={o.kind !== "CURTAINS"} />
      <Signatures labels={["مسؤول المبيعات", "المشتريات"]} />
    </PrintShell>
  );
}
