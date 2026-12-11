import { idNum } from "@/lib/format";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getOrderForPurchase } from "@/services/purchase.service";
import { listSuppliers } from "@/services/supplier.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { PROCUREMENT_STAGES } from "@/services/purchase.service";
import { PurchaseEditor } from "../PurchaseEditor";

export const dynamic = "force-dynamic";

export default async function NewPurchase({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "purchase:create")) redirect("/purchasing");
  const { order: orderId } = await searchParams;
  if (!orderId) redirect("/orders");
  const order = await getOrderForPurchase(orderId);
  if (!order) redirect("/orders");
  if (!(PROCUREMENT_STAGES as readonly string[]).includes(order.status)) redirect(`/orders/${orderId}`);

  const suppliers = (await listSuppliers()).map(s => ({ id: s.id, name: s.name }));
  const items = order.quotation.lines.map(l => {
    const cost = Math.round(Number(l.costPerM2) * Number(l.widthM) * Number(l.heightM) * 100) / 100;
    return { fabricCode: l.fabricCode, curtainType: l.curtainType, widthM: String(Number(l.widthM)), heightM: String(Number(l.heightM)), quantity: String(l.quantity), unitCost: cost > 0 ? String(cost) : "" };
  });
  return (
    <>
      <h1 className="font-display text-3xl">طلب شراء جديد — أوردر {idNum(order.number)}</h1>
      <p className="mt-2 opacity-70">العميل: {order.customer.name}. الأصناف اتنقلت من عرض السعر المعتمد والتكلفة من كتالوج الأقمشة.</p>
      <div className="mt-6">
        <PurchaseEditor poId="new" orderId={order.id} suppliers={suppliers} initial={{ supplierId: "", expectedDelivery: "", notes: "", items }} />
      </div>
    </>
  );
}
