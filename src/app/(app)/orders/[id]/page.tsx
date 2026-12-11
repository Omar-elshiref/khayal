import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getOrder } from "@/services/order.service";
import { PROCUREMENT_STAGES } from "@/services/purchase.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { ORDER_STATUS, PO_STATUS, REQUEST_KIND_LABEL, type OrderStatusKey } from "@/lib/labels";
import { describeActivity, entityLabel } from "@/lib/timeline";
import { egp, m2, idNum } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { PrintLink } from "@/components/print/PrintLink";
import { Badge } from "@/components/Badge";
import { CancelOrderForm } from "../../purchasing/Panels";
import { OrderMoney } from "./OrderMoney";

export const dynamic = "force-dynamic";

const VIEWERS = ["order:convert", "purchase:create", "purchase:review", "finance:view", "installation:schedule"] as const;

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!VIEWERS.some(p => can(actor, p))) redirect("/dashboard");
  const { id } = await params;
  const o = await getOrder(id);
  if (!o) notFound();

  const S = o.status as OrderStatusKey;
  const piece = o.kind !== "CURTAINS";
  const seePrices = can(actor, "order:convert") || can(actor, "finance:view");
  const inProcurement = (PROCUREMENT_STAGES as readonly string[]).includes(S);
  const closed = S === "CANCELLED" || S === "COMPLETED";
  const current = [...o.activities].reverse().find(a => a.reason || a.action === "transition");

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">أوردر رقم {idNum(o.number)}</h1>
        <Badge {...ORDER_STATUS[S]} />
        <span className="text-sm opacity-70">{REQUEST_KIND_LABEL[o.kind]}</span>
        <PrintLink href={`/print/order/${o.id}`} label="الأوردر" />
        {seePrices && <PrintLink href={`/print/invoice/${o.id}`} label="الفاتورة" />}
        {o.warranty && <PrintLink href={`/print/warranty/${o.id}`} label="الضمان" />}
      </div>

      <dl className="mt-5 grid gap-x-10 gap-y-2 sm:grid-cols-2 max-w-3xl">
        <div><dt className="text-sm opacity-60">العميل</dt><dd>{can(actor, "customer:manage") ? <Link className="underline" href={`/customers/${o.customer.id}`}>{o.customer.name}</Link> : o.customer.name} · <span dir="ltr">{o.customer.phone}</span></dd></div>
        <div><dt className="text-sm opacity-60">العنوان</dt><dd>{o.customer.address}{o.customer.mapUrl && <> · <a className="underline" target="_blank" rel="noopener noreferrer" href={o.customer.mapUrl}>الخريطة</a></>}</dd></div>
        <div><dt className="text-sm opacity-60">موظف المبيعات</dt><dd>{o.names[o.salesRepId] ?? "—"}</dd></div>
        <div><dt className="text-sm opacity-60">موافقة العميل</dt><dd>{fmtDateTime.format(o.approvedAt)}{o.approvalVia ? ` · ${o.approvalVia}` : ""}</dd></div>
        <div><dt className="text-sm opacity-60">عرض السعر المعتمد</dt><dd>{can(actor, "quotation:create") || can(actor, "quotation:review") ? <Link className="underline" href={`/quotations/${o.quotation.id}`}>رقم {idNum(o.quotation.number)} / نسخة {o.quotation.version.toLocaleString("ar-EG")}</Link> : `رقم ${idNum(o.quotation.number)}`}</dd></div>
        {seePrices && <div><dt className="text-sm opacity-60">قيمة الأوردر</dt><dd className="font-semibold">{egp(Number(o.totalPrice))}</dd></div>}
        {o.cancelReason && <div className="sm:col-span-2"><dt className="text-sm opacity-60">سبب الإلغاء</dt><dd>{o.cancelReason}</dd></div>}
      </dl>

      <section className="mt-6 rounded-lg border p-4 max-w-3xl" style={{ background: "var(--surface)", borderColor: "var(--color-gold-500)" }}>
        <p className="font-medium">الخطوة الجاية</p>
        <p className="mt-1 opacity-80">{
          S === "NEW" ? "مدير المشتريات ينشئ طلب شراء ويبعته للحسابات." :
          S === "AWAITING_PURCHASE_APPROVAL" ? "الحسابات تراجع طلب الشراء." :
          S === "PURCHASE_APPROVED" ? "مدير المشتريات يشتري من المورد." :
          S === "ORDERED_FROM_SUPPLIER" || S === "IN_PRODUCTION" ? "متابعة المورد لحد ما الطلب يجهز." :
          S === "READY_TO_RECEIVE" ? "تم التصنيع عند المورد. المبيعات تبلّغ العميل." :
          S === "RECEIVED" ? "البضاعة اتستلمت." :
          S === "READY_FOR_INSTALL" ? "المبيعات تتفق مع العميل على موعد التركيب وتنشئ طلب التركيب." :
          S === "INSTALL_SCHEDULED" ? "تأكيد الموعد وتنفيذ التركيب بواسطة الفني." :
          S === "INSTALLING" ? "الفني بينفذ التركيب." :
          S === "POSTPONED" ? "التركيب ماتمش: المبيعات تحدد موعد جديد." :
          S === "PENDING_COLLECTION" ? "الحسابات تتأكد من التحصيل وتقفل الأوردر." :
          S === "COMPLETED" ? "الأوردر مكتمل والضمان شغال." :
          S === "CANCELLED" ? "الأوردر ملغي." : "—"}</p>
        {current?.reason && <p className="mt-1 text-sm opacity-70">آخر ملاحظة: {current.reason}</p>}
      </section>

      <section className="mt-10">
        <h2 className="font-medium mb-3">طلبات الشراء</h2>
        {o.purchaseOrders.length > 0 ? (
          <ul className="grid gap-2 max-w-3xl">
            {o.purchaseOrders.map(p => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                <Link href={`/purchasing/${p.id}`} className="underline">طلب شراء {idNum(p.number)}</Link>
                <span>{p.supplier?.name ?? "المورد لسه ما اتحددش"}{p.supplierOrderNo ? ` — أوردر المورد ${p.supplierOrderNo}` : ""}</span>
                {(can(actor, "purchase:create") || can(actor, "purchase:review")) && <span>{egp(Number(p.totalCost))}</span>}
                <Badge {...PO_STATUS[p.status]} />
              </li>
            ))}
          </ul>
        ) : <p className="opacity-70">لسه مفيش طلبات شراء.</p>}
        <div className="mt-4 flex flex-wrap items-start gap-4">
          {inProcurement && can(actor, "purchase:create") && (
            <Link href={`/purchasing/new?order=${o.id}`} className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">طلب شراء جديد</Link>
          )}
        </div>
      </section>

      <OrderMoney actor={actor} order={o as any} />

      <section className="mt-10">
        <h2 className="font-medium mb-3">{piece ? "البنود المطلوبة" : "الستائر المطلوبة"} ({(o.quotation.totalCurtains ?? 0).toLocaleString("ar-EG")} {piece ? "" : <> · {m2(Number(o.quotation.totalAreaM2 ?? 0))}</>})</h2>
        <div className="overflow-x-auto rounded-lg border max-w-4xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          <table className="w-full text-right text-sm">
            <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
              {["الغرفة", "الكود", "النوع", "اللون", "العرض", "الارتفاع", "الكمية", ...(seePrices ? ["الإجمالي"] : [])].map(h => <th key={h} className={`p-2.5 font-medium whitespace-nowrap ${piece && ["اللون", "العرض", "الارتفاع"].includes(h) ? "hidden" : ""}`}>{h}</th>)}
            </tr></thead>
            <tbody>
              {o.quotation.lines.map(l => (
                <tr key={l.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                  <td className="p-2.5">{l.room}</td><td className="p-2.5" dir="ltr">{l.fabricCode}</td><td className="p-2.5">{l.curtainType}</td><td className={`p-2.5 ${piece ? "hidden" : ""}`}>{l.color}</td>
                  <td className={`p-2.5 ${piece ? "hidden" : ""}`}>{Number(l.widthM).toLocaleString("ar-EG")}</td><td className={`p-2.5 ${piece ? "hidden" : ""}`}>{Number(l.heightM).toLocaleString("ar-EG")}</td>
                  <td className="p-2.5">{l.quantity.toLocaleString("ar-EG")}</td>
                  {seePrices && <td className="p-2.5">{egp(Number(l.lineTotal))}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className="font-medium mb-3">سجل حركة الأوردر</h2>
        <ol className="grid gap-3 border-s ps-5" style={{ borderColor: "var(--color-gold-500)" }}>
          {o.activities.map(a => (
            <li key={a.id}>
              <p><span className="text-sm opacity-60">[{entityLabel(a.entity)}]</span> {describeActivity(a)}</p>
              {a.reason && <p className="text-sm opacity-80">السبب: {a.reason}</p>}
              <p className="text-sm opacity-60">{o.names[a.userId] ?? "—"} · {fmtDateTime.format(a.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>

      {can(actor, "order:cancel") && !closed && (
        <section className="mt-12 max-w-3xl border-t pt-6" style={{ borderColor: "var(--line)" }}>
          <h2 className="font-medium mb-3">إلغاء الأوردر (مدير النظام)</h2>
          <CancelOrderForm orderId={o.id} />
        </section>
      )}
    </>
  );
}
