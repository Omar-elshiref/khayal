import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { getInspection } from "@/services/inspection.service";
import { INSPECTION_TYPE, INSPECTION_STATUS } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { egp } from "@/lib/format";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintInspection({ params }: { params: Promise<{ id: string }> }) {
  const actor = await printGuard(["inspection:create", "inspection:execute"]);
  const { id } = await params;
  const i = await getInspection(actor, id);
  if (!i) notFound();
  const c = i.customer;
  return (
    <PrintShell title={`طلب ${INSPECTION_TYPE[i.type]}`} number={i.number} date={fmtDate.format(i.createdAt)}>
      <h2>بيانات العميل</h2>
      <Kv items={[["الاسم", c.name], ["الموبايل", <span dir="ltr">{c.phone}</span>], ["رقم إضافي", c.phone2 ? <span dir="ltr">{c.phone2}</span> : null], ["العنوان", c.address], ["رابط الموقع", c.mapUrl ? <span dir="ltr">{c.mapUrl}</span> : null]]} />
      <h2>بيانات الطلب</h2>
      <Kv items={[
        ["نوع الطلب", INSPECTION_TYPE[i.type]], ["الحالة", INSPECTION_STATUS[i.status].label],
        ["الموعد المتفق عليه", i.scheduledAt ? fmtDateTime.format(i.scheduledAt) : "لم يتحدد"],
        ["السعر", i.feeWaived ? "مجانية" : egp(Number(i.fee))],
        ["موظف المبيعات", i.names[i.salesRepId]], ["الفني المسؤول", i.technicianId ? i.names[i.technicianId] : "لم يُسند"],
        ["ملاحظات", i.notes],
      ]} />
      <Signatures labels={["توقيع الفني", "توقيع العميل"]} />
    </PrintShell>
  );
}
