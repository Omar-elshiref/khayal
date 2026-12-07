import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listPurchaseOrders } from "@/services/purchase.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { PO_STATUS, type PoStatusKey } from "@/lib/labels";
import { egp } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

export default async function PurchasingPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "purchase:create") && !can(actor, "purchase:review")) redirect("/dashboard");
  const { status } = await searchParams;
  const rows = await listPurchaseOrders(status && status in PO_STATUS ? status : undefined);
  return (
    <>
      <h1 className="font-display text-3xl">طلبات الشراء</h1>
      <p className="mt-1 opacity-70">طلب شراء جديد بيتعمل من صفحة الأوردر.</p>
      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/purchasing" className={`rounded-full border px-3 py-1 ${!status ? "bg-brown-900 text-gold-500" : ""}`}>الكل</Link>
        {(Object.keys(PO_STATUS) as PoStatusKey[]).filter(k => k !== "AWAITING_PURCHASE").map(k => (
          <Link key={k} href={`/purchasing?status=${k}`} className={`rounded-full border px-3 py-1 ${status === k ? "bg-brown-900 text-gold-500" : ""}`}>{PO_STATUS[k].label}</Link>
        ))}
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["رقم", "الأوردر", "العميل", "المورد", "التكلفة", "التسليم المتوقع", "الحالة"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/purchasing/${r.id}`} className="underline">{r.number.toLocaleString("ar-EG")}</Link></td>
                <td className="p-3">{r.order.number.toLocaleString("ar-EG")}</td>
                <td className="p-3">{r.order.customer.name}</td>
                <td className="p-3">{r.supplier.name}</td>
                <td className="p-3">{egp(Number(r.totalCost))}</td>
                <td className="p-3">{r.expectedDelivery ? fmtDateTime.format(r.expectedDelivery).split("،")[0] : "—"}</td>
                <td className="p-3"><Badge {...PO_STATUS[r.status]} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center opacity-70">مفيش طلبات شراء هنا.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
