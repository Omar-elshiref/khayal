import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listFabricsAdmin } from "@/services/fabric.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { egp } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "catalog:manage")) redirect("/dashboard");
  const { q } = await searchParams;
  const rows = await listFabricsAdmin(q);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">الأقمشة</h1>
        <Link href="/catalog/new" className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">قماش جديد</Link>
      </div>
      <form className="mt-6 flex gap-2 max-w-md">
        <input name="q" defaultValue={q} placeholder="ابحث بالكود أو الاسم" className="flex-1 rounded-md border px-3 py-2.5 bg-white text-brown-900" />
        <button className="rounded-md border border-brown-900 px-4">بحث</button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["الكود", "الاسم", "النوع", "اللون", "سعر البيع", "التكلفة", "الحالة"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(f => (
              <tr key={f.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3" dir="ltr"><Link href={`/catalog/${f.id}`} className="underline">{f.code}</Link></td>
                <td className="p-3">{f.name}</td><td className="p-3">{f.curtainType}</td><td className="p-3">{f.color}</td>
                <td className="p-3">{egp(Number(f.pricePerM2))}</td><td className="p-3">{egp(Number(f.costPerM2))}</td>
                <td className="p-3">{f.available ? "متاح" : "موقوف"}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center opacity-70">لسه مفيش أقمشة. ضيف أول كود.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
