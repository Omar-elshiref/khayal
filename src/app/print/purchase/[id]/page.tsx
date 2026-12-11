import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { getPurchaseOrder } from "@/services/purchase.service";
import { PO_STATUS } from "@/lib/labels";
import { fmtDate } from "@/lib/time";
import { egp, idNum } from "@/lib/format";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintPurchase({ params }: { params: Promise<{ id: string }> }) {
  await printGuard(["purchase:create", "purchase:review"]);
  const { id } = await params;
  const po = await getPurchaseOrder(id);
  if (!po) notFound();
  return (
    <PrintShell title="طلب شراء" number={po.number} date={fmtDate.format(po.createdAt)}>
      <h2>المورد</h2>
      <Kv items={[["المورد", po.supplier?.name ?? "لم يتحدد"], ["الموبايل", po.supplier?.phone ? <span dir="ltr">{po.supplier.phone}</span> : null], ["العنوان", po.supplier?.address], ["رقم الأوردر عند المورد", po.supplierOrderNo]]} />
      <h2>بيانات الطلب</h2>
      <Kv items={[["رقم الأوردر", idNum(po.order.number)], ["العميل", po.order.customer.name], ["الحالة", PO_STATUS[po.status].label], ["التسليم المتوقع", po.expectedDelivery ? fmtDate.format(po.expectedDelivery) : null], ["ملاحظات المشتريات", po.notes]]} />
      <table>
        <thead><tr><th>#</th><th>الكود</th><th>النوع</th><th className="num">العرض</th><th className="num">الارتفاع</th><th className="num">الكمية</th><th className="num">تكلفة الستارة</th><th className="num">الإجمالي</th></tr></thead>
        <tbody>
          {po.items.map((i, k) => (
            <tr key={i.id}><td>{(k + 1).toLocaleString("ar-EG")}</td><td dir="ltr">{i.fabricCode}</td><td>{i.curtainType}</td>
              <td className="num">{Number(i.widthM).toLocaleString("ar-EG")}</td><td className="num">{Number(i.heightM).toLocaleString("ar-EG")}</td><td className="num">{i.quantity.toLocaleString("ar-EG")}</td>
              <td className="num">{egp(Number(i.unitCost))}</td><td className="num">{egp(Number(i.lineCost))}</td></tr>
          ))}
        </tbody>
      </table>
      <table className="totals keep"><tbody><tr className="grand"><td>إجمالي تكلفة الشراء</td><td>{egp(Number(po.totalCost))}</td></tr></tbody></table>
      <Signatures labels={["مدير المشتريات", "الحسابات", "المورد"]} />
    </PrintShell>
  );
}
