import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listCustomers } from "@/services/customer.service";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(me as any, "customer:manage")) redirect("/dashboard");
  const { q } = await searchParams;
  const customers = await listCustomers(q);
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">العملاء</h1>
        <Link href="/customers/new" className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">عميل جديد</Link>
      </div>
      <form className="mt-6 flex gap-2 max-w-md">
        <input name="q" defaultValue={q} placeholder="ابحث بالاسم أو رقم الموبايل" className="flex-1 rounded-md border px-3 py-2.5 bg-white text-brown-900" />
        <button className="rounded-md border border-brown-900 px-4">بحث</button>
      </form>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            <th className="p-3 font-medium">الاسم</th><th className="p-3 font-medium">الموبايل</th><th className="p-3 font-medium">العنوان</th>
          </tr></thead>
          <tbody>
            {customers.map(c => (
              <tr key={c.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/customers/${c.id}`} className="underline">{c.name}</Link></td>
                <td className="p-3" dir="ltr">{c.phone}</td>
                <td className="p-3 opacity-80">{c.address}</td>
              </tr>
            ))}
            {customers.length === 0 && <tr><td colSpan={3} className="p-6 text-center opacity-70">{q ? "مفيش نتايج للبحث ده." : "لسه مفيش عملاء. ضيف أول عميل."}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
