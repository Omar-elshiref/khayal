import { idNum } from "@/lib/format";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getPurchaseOrder } from "@/services/purchase.service";
import { listSuppliers } from "@/services/supplier.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { toCairoLocalInput } from "@/lib/time";
import { PurchaseEditor } from "../../PurchaseEditor";

export const dynamic = "force-dynamic";

export default async function EditPurchase({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "purchase:create")) redirect("/purchasing");
  const { id } = await params;
  const po = await getPurchaseOrder(id);
  if (!po) notFound();
  if (!["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(po.status)) redirect(`/purchasing/${id}`);
  const suppliers = (await listSuppliers()).map(s => ({ id: s.id, name: s.name }));
  return (
    <>
      <h1 className="font-display text-3xl">تعديل طلب شراء {idNum(po.number)}</h1>
      <div className="mt-6">
        <PurchaseEditor poId={po.id} orderId={po.orderId} suppliers={suppliers} initial={{
          supplierId: po.supplierId ?? "", expectedDelivery: po.expectedDelivery ? toCairoLocalInput(po.expectedDelivery).slice(0, 10) : "", notes: po.notes ?? "",
          items: po.items.map(i => ({ fabricCode: i.fabricCode, curtainType: i.curtainType, widthM: String(Number(i.widthM)), heightM: String(Number(i.heightM)), quantity: String(i.quantity), unitCost: String(Number(i.unitCost)) })),
        }} />
      </div>
    </>
  );
}
