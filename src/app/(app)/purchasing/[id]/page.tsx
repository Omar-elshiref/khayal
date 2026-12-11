import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getPurchaseOrder } from "@/services/purchase.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { purchaseMachine } from "@/lib/workflow";
import { PO_STATUS, type PoStatusKey } from "@/lib/labels";
import { describeActivity } from "@/lib/timeline";
import { egp, idNum } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { PrintLink } from "@/components/print/PrintLink";
import { Badge } from "@/components/Badge";
import { listSuppliers } from "@/services/supplier.service";
import { PoTransitionForm, PoReviewForm, SupplierOrderForm } from "../Panels";

export const dynamic = "force-dynamic";

const day = (d: Date | null) => (d ? fmtDateTime.format(d).split("،")[0] : "—");

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "purchase:create") && !can(actor, "purchase:review")) redirect("/dashboard");
  const { id } = await params;
  const po = await getPurchaseOrder(id);
  if (!po) notFound();

  const S = po.status as PoStatusKey;
  const reviewing = S === "PENDING_APPROVAL" && can(actor, "purchase:review");
  const buttons = (purchaseMachine[S] ?? []).filter(t =>
    can(actor, t.permission) && t.to !== "PURCHASED" && !(S === "PENDING_APPROVAL" && t.permission === "purchase:review"));
  const suppliers = S === "APPROVED" && can(actor, "purchase:update-status") ? (await listSuppliers()).map(s => ({ id: s.id, name: s.name })) : [];
  const editable = ["DRAFT", "CHANGES_REQUESTED", "REJECTED"].includes(S) && can(actor, "purchase:create");
  const lastReason = [...po.approvals].reverse().find(a => a.reason);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">طلب شراء رقم {idNum(po.number)}</h1>
        <Badge {...PO_STATUS[S]} />
        <PrintLink href={`/print/purchase/${po.id}`} label="أمر الشراء" />
      </div>
      <dl className="mt-5 grid gap-x-10 gap-y-2 sm:grid-cols-2 max-w-3xl">
        <div><dt className="text-sm opacity-60">الأوردر</dt><dd><Link className="underline" href={`/orders/${po.order.id}`}>رقم {idNum(po.order.number)}</Link> · {po.order.customer.name}</dd></div>
        <div><dt className="text-sm opacity-60">المورد</dt><dd>{po.supplier?.name ?? "لسه ما اتحددش"}</dd></div>
        {po.supplierOrderNo && <div><dt className="text-sm opacity-60">رقم الأوردر عند المورد</dt><dd dir="ltr">{po.supplierOrderNo}</dd></div>}
        <div><dt className="text-sm opacity-60">تاريخ الطلب</dt><dd>{day(po.createdAt)}</dd></div>
        <div><dt className="text-sm opacity-60">التسليم المتوقع</dt><dd>{day(po.expectedDelivery)}</dd></div>
        <div><dt className="text-sm opacity-60">تاريخ الشراء الفعلي</dt><dd>{day(po.purchasedAt)}</dd></div>
        <div><dt className="text-sm opacity-60">تاريخ الجاهزية</dt><dd>{day(po.readyAt)}</dd></div>
        <div><dt className="text-sm opacity-60">تاريخ الاستلام</dt><dd>{day(po.receivedAt)}</dd></div>
        {po.notes && <div className="sm:col-span-2"><dt className="text-sm opacity-60">ملاحظات</dt><dd>{po.notes}</dd></div>}
        {po.postponeReason && <div className="sm:col-span-2"><dt className="text-sm opacity-60">سبب التأجيل</dt><dd>{po.postponeReason}</dd></div>}
        {po.cancelReason && <div className="sm:col-span-2"><dt className="text-sm opacity-60">سبب الإلغاء</dt><dd>{po.cancelReason}</dd></div>}
      </dl>
      {lastReason && ["REJECTED", "CHANGES_REQUESTED"].includes(S) && (
        <p className="mt-4 rounded-md border p-3 max-w-3xl" style={{ borderColor: "var(--color-gold-500)" }}>ملاحظات الحسابات: {lastReason.reason}</p>
      )}

      <div className="mt-8 overflow-x-auto rounded-lg border max-w-4xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right text-sm">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            {["الكود", "النوع", "العرض", "الارتفاع", "الكمية", "تكلفة الستارة", "الإجمالي"].map(h => <th key={h} className="p-2.5 font-medium whitespace-nowrap">{h}</th>)}
          </tr></thead>
          <tbody>
            {po.items.map(i => (
              <tr key={i.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-2.5" dir="ltr">{i.fabricCode}</td><td className="p-2.5">{i.curtainType}</td>
                <td className="p-2.5">{Number(i.widthM).toLocaleString("ar-EG")}</td><td className="p-2.5">{Number(i.heightM).toLocaleString("ar-EG")}</td>
                <td className="p-2.5">{i.quantity.toLocaleString("ar-EG")}</td><td className="p-2.5">{egp(Number(i.unitCost))}</td>
                <td className="p-2.5 font-medium">{egp(Number(i.lineCost))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-lg">إجمالي تكلفة الشراء: <strong>{egp(Number(po.totalCost))}</strong></p>

      <section className="mt-10 grid gap-8">
        {editable && <Link href={`/purchasing/${po.id}/edit`} className="justify-self-start rounded-md border border-brown-900 px-4 py-2">تعديل الطلب</Link>}
        {S === "APPROVED" && can(actor, "purchase:update-status") && <div><h2 className="font-medium mb-3">الطلب من المورد</h2><SupplierOrderForm id={po.id} suppliers={suppliers} current={po.supplierId ?? ""} /></div>}
        {reviewing && <div><h2 className="font-medium mb-3">مراجعة الحسابات</h2><PoReviewForm id={po.id} /></div>}
        {buttons.length > 0 && (
          <div><h2 className="font-medium mb-3">الإجراءات</h2>
            <div className="flex flex-wrap items-start gap-4">
              {buttons.map(t => <PoTransitionForm key={t.to} id={po.id} to={t.to as PoStatusKey} reasonRequired={t.reasonRequired} />)}
            </div>
          </div>
        )}
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className="font-medium mb-3">سجل الحركة</h2>
        <ol className="grid gap-3 border-s ps-5" style={{ borderColor: "var(--color-gold-500)" }}>
          {po.activities.map(a => (
            <li key={a.id}>
              <p>{describeActivity(a)}</p>
              {a.reason && <p className="text-sm opacity-80">السبب: {a.reason}</p>}
              <p className="text-sm opacity-60">{po.names[a.userId] ?? "—"} · {fmtDateTime.format(a.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
