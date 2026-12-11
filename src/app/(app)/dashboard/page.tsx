import Link from "next/link";
import { getCurrentUser } from "@/services/auth.service";
import { getOverviewCounts } from "@/services/dashboard.service";
import { dashboardTasks } from "@/services/tasks.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const card = { background: "var(--surface)", borderColor: "var(--line)" } as const;

export default async function Dashboard() {
  const user = (await getCurrentUser())!;
  const actor = asActor(user);
  const [groups, c] = await Promise.all([dashboardTasks(actor), can(actor, "finance:view") ? getOverviewCounts() : null]);
  const overview = c && [
    { label: "إجمالي العملاء", value: c.customers },
    { label: "طلبات زيارة جديدة", value: c.newInspections },
    { label: "عروض في انتظار الحسابات", value: c.pendingQuotations },
    { label: "أوردرات شغالة", value: c.openOrders },
  ];
  return (
    <>
      <h1 className="font-display text-3xl">أهلًا يا {user.name}</h1>
      <p className="mt-1 opacity-70">دي الشغلانات اللي مستنياك. اضغط على أي رقم تفتح القايمة.</p>

      {groups.map(g => (
        <section key={g.title} className="mt-8">
          <h2 className="font-medium mb-3">{g.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.items.map(i => (
              <Link key={i.label} href={i.href} className="rounded-lg border p-4 hover:border-gold-500" style={card}>
                <p className="text-sm opacity-70">{i.label}</p>
                <p className={`mt-1 text-3xl font-semibold ${i.count > 0 ? "" : "opacity-40"}`}>{i.count.toLocaleString("ar-EG")}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {groups.length === 0 && <p className="mt-8 opacity-70">مفيش شغلانات مخصصة لدورك دلوقتي.</p>}

      {overview && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">نظرة عامة</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {overview.map(x => (
              <div key={x.label} className="rounded-lg border p-4" style={card}>
                <p className="text-sm opacity-70">{x.label}</p>
                <p className="mt-1 text-2xl font-semibold">{x.value.toLocaleString("ar-EG")}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
