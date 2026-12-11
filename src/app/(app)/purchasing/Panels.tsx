"use client";
import { ActionForm } from "@/components/ActionForm";
import { transitionPurchaseAction, reviewPurchaseAction, placeSupplierOrderAction, cancelOrderAction } from "./actions";
import { PO_STATUS, type PoStatusKey } from "@/lib/labels";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

const BUTTON_LABEL: Partial<Record<PoStatusKey, string>> = {
  PENDING_APPROVAL: "إرسال للحسابات", PURCHASED: "تم الشراء من المورد", IN_PRODUCTION: "قيد التصنيع / التجهيز",
  READY: "جاهز للاستلام", RECEIVED: "تم الاستلام", POSTPONED: "تأجيل", CANCELLED: "إلغاء", APPROVED: "استئناف",
};

export function PoTransitionForm({ id, to, reasonRequired }: { id: string; to: PoStatusKey; reasonRequired?: boolean }) {
  const primary = to === "PENDING_APPROVAL" || to === "PURCHASED" || to === "RECEIVED";
  return (
    <ActionForm action={transitionPurchaseAction.bind(null, id, to)} submit={BUTTON_LABEL[to] ?? PO_STATUS[to].label} secondary={!primary} className="grid gap-2">
      {reasonRequired && <input name="reason" required placeholder="السبب" className={input} />}
    </ActionForm>
  );
}

export function PoReviewForm({ id }: { id: string }) {
  return (
    <ActionForm action={reviewPurchaseAction.bind(null, id)} submit="تسجيل القرار" className="grid gap-3 max-w-md">
      {[["APPROVED", "موافقة"], ["REJECTED", "رفض"], ["CHANGES_REQUESTED", "طلب تعديل"]].map(([v, l]) => (
        <label key={v} className="flex items-center gap-2"><input type="radio" name="decision" value={v} required /> {l}</label>
      ))}
      <textarea name="reason" rows={2} placeholder="السبب (إجباري في الرفض وطلب التعديل)" className={input} />
    </ActionForm>
  );
}

export const SupplierOrderForm = ({ id, suppliers, current }: { id: string; suppliers: { id: string; name: string }[]; current: string }) => (
  <ActionForm action={placeSupplierOrderAction.bind(null, id)} submit="تم الطلب من المورد" className="grid gap-3 max-w-md">
    <label className="grid gap-1 text-sm">المورد
      <select name="supplierId" defaultValue={current} required className={input}>
        <option value="" disabled>اختار المورد</option>
        {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-sm">رقم الأوردر عند المورد<input name="supplierOrderNo" required dir="ltr" className={`${input} text-left`} /></label>
  </ActionForm>
);

export const CancelOrderForm = ({ orderId }: { orderId: string }) => (
  <ActionForm action={cancelOrderAction.bind(null, orderId)} submit="إلغاء الأوردر" secondary className="grid gap-2 max-w-md">
    <textarea name="reason" required rows={2} placeholder="سبب الإلغاء (إجباري)" className={input} />
  </ActionForm>
);
