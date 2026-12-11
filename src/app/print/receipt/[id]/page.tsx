import { notFound } from "next/navigation";
import { printGuard } from "@/lib/print-guard";
import { db } from "@/lib/db";
import { orderFinancials } from "@/services/finance.service";
import { PAYMENT_KIND } from "@/lib/labels";
import { fmtDate, fmtDateTime } from "@/lib/time";
import { egp } from "@/lib/format";
import { PrintShell } from "@/components/print/PrintShell";
import { Kv, Signatures } from "@/components/print/parts";

export const dynamic = "force-dynamic";

export default async function PrintReceipt({ params }: { params: Promise<{ id: string }> }) {
  await printGuard(["payment:record", "finance:view", "order:convert"]);
  const { id } = await params;
  const p = await db.payment.findUnique({ where: { id }, include: { order: { select: { id: true, number: true, customer: { select: { name: true, phone: true } } } } } });
  if (!p) notFound();
  const f = await orderFinancials(p.order.id);
  if (!f) notFound();
  const upTo = f.payments.filter(x => x.receiptNo <= p.receiptNo);
  const paidSoFar = upTo.reduce((s, x) => s + x.amount, 0);
  const final = p.kind === "FINAL";
  return (
    <PrintShell title={final ? "إيصال استلام نهائي" : "إيصال استلام دفعة"} number={p.receiptNo} date={fmtDate.format(p.paidAt)}>
      <Kv items={[
        ["استلمنا من", p.order.customer.name], ["الموبايل", <span dir="ltr">{p.order.customer.phone}</span>],
        ["رقم الأوردر", p.order.number.toLocaleString("ar-EG", { useGrouping: false })], ["نوع الدفعة", PAYMENT_KIND[p.kind]],
        ["المبلغ", <strong>{egp(Number(p.amount))}</strong>], ["طريقة الدفع", p.method],
        ["التاريخ", fmtDateTime.format(p.paidAt)], ["إجمالي المدفوع حتى هذا الإيصال", egp(paidSoFar)],
        ["قيمة الأوردر", egp(f.total)], ["المتبقي بعد هذا الإيصال", egp(Math.round((f.total - paidSoFar) * 100) / 100)],
      ]} />
      {!p.confirmedAt && <p className="note">الدفعة دي في انتظار تأكيد الحسابات.</p>}
      <Signatures labels={["المستلم", "توقيع العميل"]} />
    </PrintShell>
  );
}
