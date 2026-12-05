"use client";
import { ActionForm } from "@/components/ActionForm";
import { createInspectionAction } from "../actions";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export function NewInspectionForm({ customers, technicians, defaultCustomer }: {
  customers: { id: string; name: string; phone: string }[];
  technicians: { id: string; name: string }[];
  defaultCustomer?: string;
}) {
  return (
    <ActionForm action={createInspectionAction} submit="إنشاء الطلب" className="grid gap-4 max-w-xl">
      <label className="grid gap-1">العميل
        <select name="customerId" required defaultValue={defaultCustomer ?? ""} className={input}>
          <option value="" disabled>اختار العميل</option>
          {customers.map(c => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}
        </select>
      </label>
      <fieldset className="flex gap-6">
        <label className="flex items-center gap-2"><input type="radio" name="type" value="INSPECTION" defaultChecked /> معاينة</label>
        <label className="flex items-center gap-2"><input type="radio" name="type" value="MEASUREMENT" /> رفع مقاسات</label>
      </fieldset>
      <label className="grid gap-1">الموعد المتفق عليه (بتوقيت مصر، اختياري)
        <input type="datetime-local" name="scheduledAt" className={input} />
      </label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="grid gap-1">سعر المعاينة (جنيه)<input name="fee" inputMode="decimal" defaultValue="0" className={input} /></label>
        <label className="flex items-end gap-2 pb-2.5"><input type="checkbox" name="feeWaived" /> المعاينة مجانية</label>
      </div>
      <label className="grid gap-1">الفني (اختياري)
        <select name="technicianId" defaultValue="" className={input}>
          <option value="">بدون إسناد دلوقتي</option>
          {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
      <label className="grid gap-1">ملاحظات<textarea name="notes" rows={2} className={input} /></label>
    </ActionForm>
  );
}
