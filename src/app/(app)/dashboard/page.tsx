import { getCurrentUser } from "@/services/auth.service";
import { getOverviewCounts } from "@/services/dashboard.service";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const user = (await getCurrentUser())!;
  const c = await getOverviewCounts();
  const cards = [
    { label: "إجمالي العملاء", value: c.customers },
    { label: "طلبات معاينة جديدة", value: c.newInspections },
    { label: "عروض أسعار في انتظار الحسابات", value: c.pendingQuotations },
    { label: "أوردرات شغالة", value: c.openOrders },
  ];
  return (
    <>
      <h1 className="font-display text-3xl">أهلًا يا {user.name}</h1>
      <p className="mt-1 opacity-70">دي نظرة سريعة على الشغل.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(x => (
          <div key={x.label} className="rounded-lg border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <p className="text-sm opacity-70">{x.label}</p>
            <p className="mt-2 text-3xl font-semibold">{x.value.toLocaleString("ar-EG")}</p>
          </div>
        ))}
      </div>
    </>
  );
}
