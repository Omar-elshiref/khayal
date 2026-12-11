"use client";
import { ActionForm } from "@/components/ActionForm";
import { recordPaymentAction, recordExpenseAction, closeOrderAction, createTicketAction, closeTicketAction, confirmPaymentAction } from "../../finance/actions";
import { createInstallationAction } from "../../installations/actions";
import { PAYMENT_KIND, PAYMENT_METHODS, EXPENSE_KIND, TICKET_KIND } from "@/lib/labels";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export const RecordPaymentForm = ({ orderId, remaining }: { orderId: string; remaining: number }) => (
  <ActionForm action={recordPaymentAction.bind(null, orderId)} submit="تسجيل الدفعة" className="grid gap-3 max-w-md">
    <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-1 text-sm">نوع الدفعة
        <select name="kind" defaultValue={remaining > 0 ? "INSTALLMENT" : "FINAL"} className={input}>
          {Object.entries(PAYMENT_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">طريقة الدفع
        <select name="method" defaultValue="" required className={input}>
          <option value="" disabled>اختار</option>
          {PAYMENT_METHODS.map(m => <option key={m}>{m}</option>)}
        </select>
      </label>
    </div>
    <label className="grid gap-1 text-sm">المبلغ (جنيه)<input name="amount" inputMode="decimal" required placeholder={String(remaining)} className={input} /></label>
  </ActionForm>
);

export const ExpenseForm = ({ orderId }: { orderId: string }) => (
  <ActionForm action={recordExpenseAction.bind(null, orderId)} submit="تسجيل المصروف" secondary className="grid gap-3 max-w-md">
    <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-1 text-sm">النوع
        <select name="kind" defaultValue="INSTALLATION" className={input}>
          {Object.entries(EXPENSE_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">المبلغ<input name="amount" inputMode="decimal" required className={input} /></label>
    </div>
    <input name="note" placeholder="ملاحظة (اختياري)" className={input} />
  </ActionForm>
);

export const CloseOrderForm = ({ orderId, remaining, isAdmin }: { orderId: string; remaining: number; isAdmin: boolean }) => (
  <ActionForm action={closeOrderAction.bind(null, orderId)} submit="إغلاق الأوردر وبدء الضمان" className="grid gap-3 max-w-md">
    {remaining > 0 && isAdmin && <textarea name="exceptionReason" rows={2} placeholder={`في متبقي ${remaining} ج.م. اكتب سبب اعتماد الإغلاق برصيد متبقي (استثناء مدير النظام)`} className={input} />}
  </ActionForm>
);

export const CreateInstallationForm = ({ orderId }: { orderId: string }) => (
  <ActionForm action={createInstallationAction.bind(null, orderId)} submit="إنشاء طلب التركيب" className="grid gap-3 max-w-md">
    <label className="grid gap-1 text-sm">الموعد المتفق عليه مع العميل (بتوقيت مصر)<input type="datetime-local" name="scheduledAt" required className={input} /></label>
    <textarea name="notes" rows={2} placeholder="ملاحظات التركيب" className={input} />
    <p className="text-sm opacity-70">الطلب هيروح لمدير المشتريات يحدد الفني ويأكد الموعد.</p>
  </ActionForm>
);

export const TicketForm = ({ orderId }: { orderId: string }) => (
  <ActionForm action={createTicketAction.bind(null, orderId)} submit="تسجيل الطلب" secondary className="grid gap-3 max-w-md">
    <select name="kind" defaultValue="MAINTENANCE" className={input}>
      {Object.entries(TICKET_KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
    <textarea name="details" rows={2} required placeholder="تفاصيل الصيانة أو الشكوى" className={input} />
  </ActionForm>
);

export const CloseTicketButton = ({ orderId, ticketId }: { orderId: string; ticketId: string }) => (
  <ActionForm action={closeTicketAction.bind(null, orderId, ticketId)} submit="قفل" secondary className="grid" />
);

export const ConfirmPaymentButton = ({ orderId, paymentId }: { orderId: string; paymentId: string }) => (
  <ActionForm action={confirmPaymentAction.bind(null, orderId, paymentId)} submit="تأكيد الاستلام" secondary className="grid" />
);
