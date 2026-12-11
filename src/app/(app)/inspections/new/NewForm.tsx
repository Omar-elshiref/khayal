"use client";
import { ActionForm } from "@/components/ActionForm";
import { createInspectionAction } from "../actions";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export function NewInspectionForm({ customers, defaultCustomer }: {
  customers: { id: string; name: string; phone: string }[]; defaultCustomer?: string;
}) {
  return (
    <ActionForm action={createInspectionAction} submit="إرسال لمدير المشتريات" className="grid gap-4 max-w-xl">
      <label className="grid gap-1">العميل
        <select name="customerId" required defaultValue={defaultCustomer ?? ""} className={input}>
          <option value="" disabled>اختار العميل</option>
          {customers.map(c => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}
        </select>
      </label>
      <fieldset className="grid gap-2">
        <label className="flex items-center gap-2"><input type="radio" name="type" value="MEASUREMENT" defaultChecked /> رفع مقاسات (ستائر)</label>
        <label className="flex items-center gap-2"><input type="radio" name="type" value="INSPECTION" /> معاينة (صيانة)</label>
      </fieldset>
      <label className="grid gap-1">الموعد المتفق عليه مع العميل (بتوقيت مصر)
        <input type="datetime-local" name="scheduledAt" className={input} />
        <small className="opacity-70">من غير موعد الطلب بيفضل عندك ومش بيروح لمدير المشتريات.</small>
      </label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="grid gap-1">سعر الزيارة (جنيه)<input name="fee" inputMode="decimal" defaultValue="0" className={input} /></label>
        <label className="flex items-end gap-2 pb-2.5"><input type="checkbox" name="feeWaived" /> الزيارة مجانية</label>
      </div>
      <label className="grid gap-1">ملاحظات لمدير المشتريات<textarea name="notes" rows={2} className={input} /></label>
    </ActionForm>
  );
}
