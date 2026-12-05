import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listQuotations } from "@/services/quotation.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { QUOTATION_STATUS, type QuotationStatusKey } from "@/lib/labels";
import { egp } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

export default async function QuotationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "quotation:create") && !can(actor, "quotation:review")) redirect("/dashboard");
  const { status } = await searchParams;
  const rows = await listQuotations(status && status in QUOTATION_STATUS ? status : undefined);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">عروض الأسعار</h1>
        {can(actor, "quotation:create") && <Link href="/quotations/new" className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">عرض سعر جديد</Link>}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/quotations" className={`rounded-full border px-3 py-1 ${!status ? "bg-brown-900 text-gold-500" : ""}`}>الكل</Link>
        {(Object.keys(QUOTATION_STATUS) as QuotationStatusKey[]).map(k => (
          <Link key={k} href={`/quotations?status=${k}`} className={`rounded-full border px-3 py-1 ${status === k ? "bg-brown-900 text-gold-500" : ""}`}>{QUOTATION_STATUS[k].label}</Link>
        ))}
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["رقم", "العميل", "الإجمالي", "التاريخ", "الحالة"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/quotations/${r.id}`} className="underline">{r.number.toLocaleString("ar-EG")} / نسخة {r.version.toLocaleString("ar-EG")}</Link></td>
                <td className="p-3">{r.customer.name}</td>
                <td className="p-3">{r.grandTotal != null ? egp(Number(r.grandTotal)) : "—"}</td>
                <td className="p-3">{fmtDateTime.format(r.createdAt)}</td>
                <td className="p-3"><Badge {...QUOTATION_STATUS[r.status]} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="p-6 text-center opacity-70">مفيش عروض هنا.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
