import { idNum } from "@/lib/format";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listInstallations } from "@/services/installation.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { INSTALL_STATUS, type InstallStatusKey } from "@/lib/labels";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

export default async function InstallationsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "installation:schedule") && !can(actor, "installation:execute") && !can(actor, "installation:assign")) redirect("/dashboard");
  const { status } = await searchParams;
  const rows = await listInstallations(actor, status && status in INSTALL_STATUS ? status : undefined);
  return (
    <>
      <h1 className="font-display text-3xl">التركيبات</h1>
      <p className="mt-1 opacity-70">طلب التركيب بيتعمل من صفحة الأوردر لما يبقى "جاهز للتركيب".</p>
      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/installations" className={`rounded-full border px-3 py-1 ${!status ? "bg-brown-900 text-gold-500" : ""}`}>الكل</Link>
        {(Object.keys(INSTALL_STATUS) as InstallStatusKey[]).map(k => (
          <Link key={k} href={`/installations?status=${k}`} className={`rounded-full border px-3 py-1 ${status === k ? "bg-brown-900 text-gold-500" : ""}`}>{INSTALL_STATUS[k].label}</Link>
        ))}
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["رقم", "الأوردر", "العميل", "الموعد", "الفني", "الحالة"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/installations/${r.id}`} className="underline">{idNum(r.number)}</Link></td>
                <td className="p-3">{idNum(r.order.number)}</td>
                <td className="p-3">{r.order.customer.name}</td>
                <td className="p-3">{r.scheduledAt ? fmtDateTime.format(r.scheduledAt) : "—"}</td>
                <td className="p-3">{r.technicianName ?? "—"}</td>
                <td className="p-3"><Badge {...INSTALL_STATUS[r.status]} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center opacity-70">مفيش تركيبات هنا.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
