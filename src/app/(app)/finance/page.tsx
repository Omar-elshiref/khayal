import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { financeDashboard } from "@/services/finance.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { ORDER_STATUS, PAYMENT_KIND, type OrderStatusKey } from "@/lib/labels";
import { egp, idNum } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

const card = { background: "var(--surface)", borderColor: "var(--line)" } as const;

export default async function FinancePage() {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "finance:view")) redirect("/dashboard");
  const d = await financeDashboard();
  const t = d.totals;
  const stats = [
    { label: "إجمالي المبيعات (أوردرات غير ملغية)", value: egp(t.salesTotal) },
    { label: "إجمالي التحصيلات", value: egp(t.collected) },
    { label: "إجمالي المبالغ المستحقة", value: egp(t.receivables) },
    { label: "تكلفة المشتريات", value: egp(t.purchaseCost) },
    { label: "مصروفات فعلية", value: egp(t.expenses) },
    { label: "صافي الربح التقديري", value: egp(t.estimatedProfit) },
  ];
  return (
    <>
      <h1 className="font-display text-3xl">الحسابات</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 max-w-2xl">
        <Link href="/quotations?status=PENDING_ACCOUNTING" className="rounded-lg border p-5 hover:border-gold-500" style={card}>
          <p className="text-sm opacity-70">عروض أسعار في انتظار موافقتك</p><p className="mt-2 text-3xl font-semibold">{d.pendingQuotations.toLocaleString("ar-EG")}</p>
        </Link>
        <Link href="/purchasing?status=PENDING_APPROVAL" className="rounded-lg border p-5 hover:border-gold-500" style={card}>
          <p className="text-sm opacity-70">طلبات شراء في انتظار موافقتك</p><p className="mt-2 text-3xl font-semibold">{d.pendingPurchases.toLocaleString("ar-EG")}</p>
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stats.map(s => (
          <div key={s.label} className="rounded-lg border p-5" style={card}>
            <p className="text-sm opacity-70">{s.label}</p><p className="mt-2 text-2xl font-semibold">{s.value}</p>
          </div>
        ))}
      </div>
      <p className="mt-2 text-sm opacity-60">قيمة الأوردر مش بتتحسب كتحصيل غير بالدفعات المسجّلة فعلًا.</p>

      <section className="mt-10">
        <h2 className="font-medium mb-3">دفعات مستنية تأكيدك ({d.pendingConfirm.length.toLocaleString("ar-EG")})</h2>
        <ul className="grid gap-2 max-w-3xl">
          {d.pendingConfirm.map(p => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" style={card}>
              <span>إيصال {p.receiptNo.toLocaleString("ar-EG")} — {p.customer}</span><span>{egp(p.amount)} · {p.method}</span>
              <Link href={`/orders/${p.orderId}`} className="underline">افتح الأوردر وأكّد</Link>
            </li>
          ))}
          {d.pendingConfirm.length === 0 && <li className="opacity-70">مفيش دفعات مستنية.</li>}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-medium mb-3">أوردرات تحتاج مراجعة مالية وإغلاق ({d.needsReview.length.toLocaleString("ar-EG")})</h2>
        <div className="overflow-x-auto rounded-lg border max-w-4xl" style={card}>
          <table className="w-full text-right text-sm">
            <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>{["الأوردر", "العميل", "القيمة", "المدفوع", "المتبقي"].map(h => <th key={h} className="p-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {d.needsReview.map(r => (
                <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                  <td className="p-2.5"><Link href={`/orders/${r.id}`} className="underline">{idNum(r.number)}</Link></td>
                  <td className="p-2.5">{r.customer}</td><td className="p-2.5">{egp(r.total)}</td><td className="p-2.5">{egp(r.paid)}</td><td className="p-2.5 font-medium">{egp(r.remaining)}</td>
                </tr>
              ))}
              {d.needsReview.length === 0 && <tr><td colSpan={5} className="p-5 text-center opacity-70">مفيش أوردرات مستنية.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-medium mb-3">المبالغ المستحقة</h2>
        <div className="overflow-x-auto rounded-lg border max-w-4xl" style={card}>
          <table className="w-full text-right text-sm">
            <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>{["الأوردر", "العميل", "الحالة", "القيمة", "المدفوع", "المتبقي"].map(h => <th key={h} className="p-2.5 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {d.receivables.map(r => (
                <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                  <td className="p-2.5"><Link href={`/orders/${r.id}`} className="underline">{idNum(r.number)}</Link></td>
                  <td className="p-2.5">{r.customer}</td><td className="p-2.5"><Badge {...ORDER_STATUS[r.status as OrderStatusKey]} /></td>
                  <td className="p-2.5">{egp(r.total)}</td><td className="p-2.5">{egp(r.paid)}</td><td className="p-2.5 font-medium">{egp(r.remaining)}</td>
                </tr>
              ))}
              {d.receivables.length === 0 && <tr><td colSpan={6} className="p-5 text-center opacity-70">مفيش مبالغ مستحقة.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-medium mb-3">آخر المدفوعات</h2>
        <div className="overflow-x-auto rounded-lg border max-w-4xl" style={card}>
          <table className="w-full text-right text-sm">
            <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>{["إيصال", "الأوردر", "العميل", "النوع", "المبلغ", "الطريقة", "التاريخ"].map(h => <th key={h} className="p-2.5 font-medium whitespace-nowrap">{h}</th>)}</tr></thead>
            <tbody>
              {d.recent.map(p => (
                <tr key={p.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                  <td className="p-2.5">{idNum(p.receiptNo)}</td>
                  <td className="p-2.5"><Link href={`/orders/${p.orderId}`} className="underline">{idNum(p.orderNumber)}</Link></td>
                  <td className="p-2.5">{p.customer}</td><td className="p-2.5">{PAYMENT_KIND[p.kind]}</td>
                  <td className="p-2.5">{egp(p.amount)}</td><td className="p-2.5">{p.method}</td><td className="p-2.5">{fmtDateTime.format(p.paidAt)}</td>
                </tr>
              ))}
              {d.recent.length === 0 && <tr><td colSpan={7} className="p-5 text-center opacity-70">لسه مفيش مدفوعات.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
