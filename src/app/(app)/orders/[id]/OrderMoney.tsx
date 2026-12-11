import Link from "next/link";
import type { Actor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { orderFinancials } from "@/services/finance.service";
import { INSTALL_STATUS, PAYMENT_KIND, EXPENSE_KIND, TICKET_KIND } from "@/lib/labels";
import { egp, idNum } from "@/lib/format";
import { fmtDateTime } from "@/lib/time";
import { Badge } from "@/components/Badge";
import { RecordPaymentForm, ExpenseForm, CloseOrderForm, CreateInstallationForm, TicketForm, CloseTicketButton, ConfirmPaymentButton } from "./FinancePanels";

type O = {
  id: string; status: string;
  installations: { id: string; number: number; status: keyof typeof INSTALL_STATUS; scheduledAt: Date | null }[];
  warranty: { number: number; startDate: Date; endDate: Date } | null;
  tickets: { id: string; kind: string; details: string; status: string; createdAt: Date }[];
  names: Record<string, string>;
};

const day = (d: Date) => fmtDateTime.format(d).split("،")[0];

/** Installation, collection, closing, warranty and service requests for one order. Server component: each block checks permissions itself. */
export async function OrderMoney({ actor, order }: { actor: Actor; order: O }) {
  const S = order.status;
  const canSchedule = can(actor, "installation:schedule");
  const seeMoney = can(actor, "payment:record") || can(actor, "finance:view") || can(actor, "order:convert");
  const f = seeMoney ? await orderFinancials(order.id) : null;
  const canTicket = can(actor, "customer:manage");

  return (
    <>
      {(order.installations.length > 0 || (canSchedule && S === "READY_FOR_INSTALL")) && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">التركيب</h2>
          <ul className="grid gap-2 max-w-3xl">
            {order.installations.map(i => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                <Link href={`/installations/${i.id}`} className="underline">تركيب رقم {idNum(i.number)}</Link>
                <span>{i.scheduledAt ? fmtDateTime.format(i.scheduledAt) : "من غير موعد"}</span>
                <Badge {...INSTALL_STATUS[i.status]} />
              </li>
            ))}
          </ul>
          {canSchedule && S === "READY_FOR_INSTALL" && order.installations.length === 0 && (
            <div className="mt-4"><CreateInstallationForm orderId={order.id} /></div>
          )}
        </section>
      )}

      {f && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">التحصيل</h2>
          <dl className="grid grid-cols-2 gap-y-1.5 max-w-sm">
            <dt>قيمة الأوردر</dt><dd>{egp(f.total)}</dd>
            <dt>المدفوع</dt><dd>{egp(f.paid)}</dd>
            <dt className="font-semibold">المتبقي</dt><dd className="font-semibold">{egp(f.remaining)}</dd>
          </dl>
          {f.payments.length > 0 && (
            <div className="mt-4 overflow-x-auto rounded-lg border max-w-3xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
              <table className="w-full text-right text-sm">
                <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
                  {["إيصال", "النوع", "المبلغ", "الطريقة", "التاريخ", "سجّلها", "تأكيد الحسابات", "طباعة"].map(h => <th key={h} className="p-2.5 font-medium whitespace-nowrap">{h}</th>)}
                </tr></thead>
                <tbody>
                  {f.payments.map(p => (
                    <tr key={p.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                      <td className="p-2.5">{idNum(p.receiptNo)}</td><td className="p-2.5">{PAYMENT_KIND[p.kind]}</td>
                      <td className="p-2.5">{egp(p.amount)}</td><td className="p-2.5">{p.method}</td>
                      <td className="p-2.5">{fmtDateTime.format(p.paidAt)}</td><td className="p-2.5">{order.names[p.byUserId] ?? "—"}</td>
                      <td className="p-2.5">{p.confirmedAt ? "اتأكدت" : can(actor, "payment:confirm") ? <ConfirmPaymentButton orderId={order.id} paymentId={p.id} /> : "في انتظار الحسابات"}</td>
                      <td className="p-2.5"><a href={`/print/receipt/${p.id}`} target="_blank" rel="noopener noreferrer" className="underline">إيصال</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {can(actor, "payment:record") && S !== "CANCELLED" && f.remaining > 0 && <div className="mt-4"><RecordPaymentForm orderId={order.id} remaining={f.remaining} /></div>}
          {S === "PENDING_COLLECTION" && can(actor, "order:close") && (
            <div className="mt-6"><h3 className="font-medium mb-2">إغلاق الأوردر</h3><CloseOrderForm orderId={order.id} remaining={f.remaining} isAdmin={actor.role === "ADMIN"} /></div>
          )}
        </section>
      )}

      {f && can(actor, "finance:view") && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">الربحية {S === "COMPLETED" ? "(فعلي)" : "(تقديري لحد دلوقتي)"}</h2>
          <dl className="grid grid-cols-2 gap-y-1.5 max-w-sm">
            <dt>قيمة البيع</dt><dd>{egp(f.total)}</dd>
            <dt>تكلفة الأقمشة المتوقعة (من العرض)</dt><dd>{egp(f.fabricCostEstimate)}</dd>
            <dt>الربح المتوقع</dt><dd>{egp(f.expectedProfit)}</dd>
            <dt>تكلفة المشتريات الفعلية</dt><dd>{egp(f.purchaseCost)}</dd>
            <dt>مصروفات (تركيب ونقل وأخرى)</dt><dd>{egp(f.expensesTotal)}</dd>
            <dt>إجمالي التكلفة</dt><dd>{egp(f.actualCost)}</dd>
            <dt className="font-semibold">صافي الربح</dt><dd className="font-semibold">{egp(f.actualProfit)} ({f.marginPct.toLocaleString("ar-EG")}%)</dd>
          </dl>
          {f.expenses.length > 0 && (
            <ul className="mt-3 grid gap-1 text-sm max-w-sm">
              {f.expenses.map(e => <li key={e.id}>{EXPENSE_KIND[e.kind as keyof typeof EXPENSE_KIND] ?? e.kind}: {egp(e.amount)}{e.note ? ` — ${e.note}` : ""}</li>)}
            </ul>
          )}
          {can(actor, "expense:record") && S !== "CANCELLED" && <div className="mt-4"><ExpenseForm orderId={order.id} /></div>}
        </section>
      )}

      {order.warranty && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">الضمان</h2>
          <p>ضمان رقم {idNum(order.warranty.number)}: من {day(order.warranty.startDate)} لحد {day(order.warranty.endDate)} (3 شهور من تاريخ التركيب)</p>
        </section>
      )}

      {(order.tickets.length > 0 || (canTicket && S === "COMPLETED")) && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">الصيانة والشكاوى</h2>
          <ul className="grid gap-2 max-w-3xl">
            {order.tickets.map(t => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
                <span><strong>{TICKET_KIND[t.kind as keyof typeof TICKET_KIND] ?? t.kind}</strong> — {t.details} <small className="opacity-60">({day(t.createdAt)})</small></span>
                {t.status === "OPEN" ? (canTicket ? <CloseTicketButton orderId={order.id} ticketId={t.id} /> : <span>مفتوح</span>) : <span className="opacity-60">اتقفل</span>}
              </li>
            ))}
          </ul>
          {canTicket && S === "COMPLETED" && <div className="mt-4"><TicketForm orderId={order.id} /></div>}
        </section>
      )}
    </>
  );
}
