import { idNum } from "@/lib/format";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listInspections } from "@/services/inspection.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { INSPECTION_STATUS, INSPECTION_TYPE, type InspectionStatusKey } from "@/lib/labels";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

export default async function InspectionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "inspection:create") && !can(actor, "inspection:assign") && !can(actor, "inspection:execute")) redirect("/dashboard");
  const { status } = await searchParams;
  const rows = await listInspections(actor, status && status in INSPECTION_STATUS ? status : undefined);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">طلبات رفع المقاسات والمعاينة</h1>
        {can(actor, "inspection:create") && (
          <Link href="/inspections/new" className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">طلب جديد</Link>
        )}
      </div>
      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/inspections" className={`rounded-full border px-3 py-1 ${!status ? "bg-brown-900 text-gold-500" : ""}`}>الكل</Link>
        {(Object.keys(INSPECTION_STATUS) as InspectionStatusKey[]).map(k => (
          <Link key={k} href={`/inspections?status=${k}`} className={`rounded-full border px-3 py-1 ${status === k ? "bg-brown-900 text-gold-500" : ""}`}>{INSPECTION_STATUS[k].label}</Link>
        ))}
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["رقم", "العميل", "النوع", "الموعد", "الفني", "الحالة"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/inspections/${r.id}`} className="underline">{idNum(r.number)}</Link></td>
                <td className="p-3">{r.customer.name}</td>
                <td className="p-3">{INSPECTION_TYPE[r.type]}</td>
                <td className="p-3">{r.scheduledAt ? fmtDateTime.format(r.scheduledAt) : "—"}</td>
                <td className="p-3">{r.technicianName ?? "—"}</td>
                <td className="p-3"><Badge {...INSPECTION_STATUS[r.status]} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center opacity-70">مفيش طلبات هنا.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
