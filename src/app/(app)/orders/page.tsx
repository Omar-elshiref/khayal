import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listOrders } from "@/services/order.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { ORDER_STATUS, type OrderStatusKey } from "@/lib/labels";
import { egp } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

const ORDER_VIEWERS = ["order:convert", "purchase:create", "purchase:review", "finance:view", "installation:schedule"] as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!ORDER_VIEWERS.some(p => can(actor, p))) redirect("/dashboard");
  const seePrices = can(actor, "order:convert") || can(actor, "finance:view");
  const { status } = await searchParams;
  const rows = await listOrders(status && status in ORDER_STATUS ? status : undefined);
  return (
    <>
      <h1 className="font-display text-3xl">الأوردرات</h1>
      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/orders" className={`rounded-full border px-3 py-1 ${!status ? "bg-brown-900 text-gold-500" : ""}`}>الكل</Link>
        {(Object.keys(ORDER_STATUS) as OrderStatusKey[]).map(k => (
          <Link key={k} href={`/orders?status=${k}`} className={`rounded-full border px-3 py-1 ${status === k ? "bg-brown-900 text-gold-500" : ""}`}>{ORDER_STATUS[k].label}</Link>
        ))}
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["رقم", "العميل", "تاريخ الموافقة", ...(seePrices ? ["الإجمالي"] : []), "الحالة"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/orders/${r.id}`} className="underline">{r.number.toLocaleString("ar-EG")}</Link></td>
                <td className="p-3">{r.customer.name}</td>
                <td className="p-3">{fmtDateTime.format(r.approvedAt)}</td>
                {seePrices && <td className="p-3">{egp(Number(r.totalPrice))}</td>}
                <td className="p-3"><Badge {...ORDER_STATUS[r.status]} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={seePrices ? 5 : 4} className="p-6 text-center opacity-70">مفيش أوردرات هنا.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
