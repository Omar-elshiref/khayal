import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { getOrder } from "@/services/order.service";
import { warrantyTerms } from "@/lib/company";
import { fmtDate } from "@/lib/time";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, LinesTable, Terms, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintWarranty({ params }: { params: Promise<{ id: string }> }) {
  await printGuard(["customer:manage", "finance:view", "order:close", "order:convert"]);
  const { id } = await params;
  const o = await getOrder(id);
  if (!o || !o.warranty) notFound();
  const w = o.warranty;
  return (
    <PrintShell title="شهادة ضمان" number={w.number} date={fmtDate.format(w.startDate)}>
      <Kv items={[
        ["العميل", o.customer.name], ["الموبايل", <span dir="ltr">{o.customer.phone}</span>],
        ["رقم الأوردر", o.number.toLocaleString("ar-EG", { useGrouping: false })], ["مدة الضمان", "3 شهور"],
        ["تاريخ التركيب (بداية الضمان)", fmtDate.format(w.startDate)], ["نهاية الضمان", fmtDate.format(w.endDate)],
      ]} />
      <h2>المنتجات المشمولة</h2>
      <LinesTable lines={o.quotation.lines} prices={false} simple={o.kind !== "CURTAINS"} />
      <h2>شروط الضمان</h2>
      <Terms items={warrantyTerms(o.number)} />
      <Signatures labels={["ختم الشركة", "توقيع العميل"]} />
    </PrintShell>
  );
}
