import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listSuppliers } from "@/services/supplier.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "supplier:manage")) redirect("/dashboard");
  const rows = await listSuppliers();
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">الموردين</h1>
        <Link href="/suppliers/new" className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">مورد جديد</Link>
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["الاسم", "الموبايل", "التقييم", "طلبات الشراء"].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {rows.map(s => (
              <tr key={s.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3"><Link href={`/suppliers/${s.id}`} className="underline">{s.name}</Link></td>
                <td className="p-3" dir="ltr">{s.phone}</td>
                <td className="p-3">{s.rating ? `${s.rating.toLocaleString("ar-EG")} / ٥` : "—"}</td>
                <td className="p-3">{s._count.purchaseOrders.toLocaleString("ar-EG")}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={4} className="p-6 text-center opacity-70">لسه مفيش موردين. ضيف أول مورد.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
