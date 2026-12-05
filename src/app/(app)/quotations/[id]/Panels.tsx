"use client";
import { ActionForm } from "@/components/ActionForm";
import { submitAction, sendAction, reviewAction, customerDecisionAction, newVersionAction, convertAction } from "../actions";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export const SubmitButton = ({ id }: { id: string }) => <ActionForm action={submitAction.bind(null, id)} submit="إرسال للحسابات" className="grid" />;
export const SendButton = ({ id }: { id: string }) => <ActionForm action={sendAction.bind(null, id)} submit="سجّل إنه اتبعت للعميل" className="grid" />;
export const ConvertButton = ({ id }: { id: string }) => <ActionForm action={convertAction.bind(null, id)} submit="تحويل لأوردر تنفيذي" className="grid" />;

export function ReviewForm({ id }: { id: string }) {
  return (
    <ActionForm action={reviewAction.bind(null, id)} submit="تسجيل القرار" className="grid gap-3 max-w-md">
      {[["APPROVED", "موافقة"], ["REJECTED", "رفض"], ["CHANGES_REQUESTED", "طلب تعديل"]].map(([v, l]) => (
        <label key={v} className="flex items-center gap-2"><input type="radio" name="decision" value={v} required /> {l}</label>
      ))}
      <textarea name="reason" rows={2} placeholder="السبب (إجباري في الرفض وطلب التعديل)" className={input} />
    </ActionForm>
  );
}

export function CustomerDecisionForm({ id, canNoResponse }: { id: string; canNoResponse: boolean }) {
  return (
    <ActionForm action={customerDecisionAction.bind(null, id)} submit="تسجيل قرار العميل" className="grid gap-3 max-w-md">
      {[["APPROVED", "وافق"], ["CHANGES_REQUESTED", "طلب تعديل"], ["REJECTED", "رفض"], ...(canNoResponse ? [["NO_RESPONSE", "لسه ما ردش"]] : [])].map(([v, l]) => (
        <label key={v} className="flex items-center gap-2"><input type="radio" name="decision" value={v} required /> {l}</label>
      ))}
      <label className="grid gap-1 text-sm">طريقة تأكيد الموافقة (إجباري عند الموافقة)
        <select name="via" defaultValue="" className={input}>
          <option value="">—</option><option>واتساب</option><option>مكالمة تليفون</option><option>حضوري</option><option>رسالة نصية</option>
        </select>
      </label>
      <textarea name="reason" rows={2} placeholder="السبب أو التعديلات المطلوبة (إجباري في التعديل والرفض)" className={input} />
    </ActionForm>
  );
}

export function NewVersionForm({ id }: { id: string }) {
  return (
    <ActionForm action={newVersionAction.bind(null, id)} submit="إنشاء نسخة جديدة" className="grid gap-3 max-w-md">
      <textarea name="changeNote" required rows={2} placeholder="إيه اللي هيتعدّل في النسخة الجديدة؟" className={input} />
    </ActionForm>
  );
}
