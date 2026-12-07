import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getSupplier } from "@/services/supplier.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { PO_STATUS } from "@/lib/labels";
import { egp } from "@/lib/format";
import { Badge } from "@/components/Badge";
import { SupplierForm } from "../SupplierForm";
import { updateSupplierAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "supplier:manage")) redirect("/dashboard");
  const { id } = await params;
  const s = await getSupplier(id);
  if (!s) notFound();
  return (
    <>
      <h1 className="font-display text-3xl">{s.name}</h1>
      <div className="mt-6"><SupplierForm action={updateSupplierAction.bind(null, s.id)} submit="حفظ التعديلات" defaults={s} /></div>
      <section className="mt-10 max-w-2xl">
        <h2 className="font-medium mb-3">سجل طلبات الشراء</h2>
        <ul className="grid gap-2">
          {s.purchaseOrders.map(p => (
            <li key={p.id} className="flex items-center justify-between rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
              <Link href={`/purchasing/${p.id}`} className="underline">طلب شراء {p.number.toLocaleString("ar-EG")}</Link>
              <span>{egp(Number(p.totalCost))}</span>
              <Badge {...PO_STATUS[p.status]} />
            </li>
          ))}
          {s.purchaseOrders.length === 0 && <li className="opacity-70">مفيش طلبات شراء مع المورد ده لسه.</li>}
        </ul>
      </section>
    </>
  );
}
