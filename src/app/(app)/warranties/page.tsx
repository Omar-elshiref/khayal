import { idNum } from "@/lib/format";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listWarranties } from "@/services/finance.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { fmtDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

const day = (d: Date) => fmtDateTime.format(d).split("،")[0];

export default async function WarrantiesPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "customer:manage") && !can(actor, "finance:view") && !can(actor, "order:close")) redirect("/dashboard");
  const rows = await listWarranties();
  const now = Date.now();
  return (
    <>
      <h1 className="font-display text-3xl">الضمان والصيانة</h1>
      <p className="mt-1 opacity-70">الضمان 3 شهور من تاريخ التركيب. الأقرب انتهاءً فوق. طلبات الصيانة والشكاوى بتتسجل من صفحة الأوردر.</p>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["الضمان", "الأوردر", "العميل", "من", "إلى", "الحالة", "طلبات مفتوحة"].map(h => <th key={h} className="p-3 font-medium whitespace-nowrap">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(w => {
              const left = Math.ceil((w.endDate.getTime() - now) / 86400000);
              const state = left < 0 ? { t: "انتهى", c: "opacity-60" } : left <= 30 ? { t: `ينتهي خلال ${left.toLocaleString("ar-EG")} يوم`, c: "text-warn font-medium" } : { t: `ساري (${left.toLocaleString("ar-EG")} يوم)`, c: "text-ok" };
              return (
                <tr key={w.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                  <td className="p-3">{idNum(w.number)}</td>
                  <td className="p-3"><Link href={`/orders/${w.order.id}`} className="underline">{idNum(w.order.number)}</Link></td>
                  <td className="p-3">{w.order.customer.name} · <span dir="ltr">{w.order.customer.phone}</span></td>
                  <td className="p-3">{day(w.startDate)}</td><td className="p-3">{day(w.endDate)}</td>
                  <td className={`p-3 ${state.c}`}>{state.t}</td>
                  <td className="p-3">{w.order.tickets.length.toLocaleString("ar-EG")}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center opacity-70">لسه مفيش ضمانات. بتبدأ لما أوردر يتقفل.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
