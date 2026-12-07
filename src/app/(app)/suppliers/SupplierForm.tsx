"use client";
import { ActionForm } from "@/components/ActionForm";
import type { FormState } from "@/lib/form";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";
export interface SupplierDefaults { name?: string; phone?: string | null; address?: string | null; rating?: number | null; notes?: string | null }

export function SupplierForm({ action, defaults = {}, submit }: { action: (s: FormState, fd: FormData) => Promise<FormState>; defaults?: SupplierDefaults; submit: string }) {
  return (
    <ActionForm action={action} submit={submit} className="grid gap-4 max-w-xl">
      <label className="grid gap-1">اسم المورد<input name="name" required defaultValue={defaults.name} className={input} /></label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="grid gap-1">الموبايل<input name="phone" defaultValue={defaults.phone ?? ""} inputMode="tel" dir="ltr" className={`${input} text-left`} /></label>
        <label className="grid gap-1">التقييم (1 إلى 5)<input name="rating" defaultValue={defaults.rating ?? ""} inputMode="numeric" className={input} /></label>
      </div>
      <label className="grid gap-1">العنوان<input name="address" defaultValue={defaults.address ?? ""} className={input} /></label>
      <label className="grid gap-1">ملاحظات التعامل<textarea name="notes" rows={2} defaultValue={defaults.notes ?? ""} className={input} /></label>
    </ActionForm>
  );
}
