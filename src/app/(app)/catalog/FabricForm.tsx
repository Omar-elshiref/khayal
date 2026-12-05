"use client";
import { ActionForm } from "@/components/ActionForm";
import type { FormState } from "@/lib/form";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";
export interface FabricDefaults { code?: string; name?: string; curtainType?: string; color?: string | null; category?: string | null; pricePerM2?: number; costPerM2?: number; available?: boolean }

export function FabricForm({ action, defaults = {}, submit }: { action: (s: FormState, fd: FormData) => Promise<FormState>; defaults?: FabricDefaults; submit: string }) {
  return (
    <ActionForm action={action} submit={submit} className="grid gap-4 max-w-xl">
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="grid gap-1">كود القماش<input name="code" required defaultValue={defaults.code} dir="ltr" className={`${input} text-left`} /></label>
        <label className="grid gap-1">اسم القماش<input name="name" required defaultValue={defaults.name} className={input} /></label>
        <label className="grid gap-1">نوع الستارة<input name="curtainType" required defaultValue={defaults.curtainType} className={input} /></label>
        <label className="grid gap-1">اللون<input name="color" defaultValue={defaults.color ?? ""} className={input} /></label>
        <label className="grid gap-1">التصنيف<input name="category" defaultValue={defaults.category ?? ""} className={input} /></label>
        <span />
        <label className="grid gap-1">سعر البيع للمتر المربع<input name="pricePerM2" required inputMode="decimal" defaultValue={defaults.pricePerM2 ?? ""} className={input} /></label>
        <label className="grid gap-1">سعر التكلفة للمتر المربع<input name="costPerM2" required inputMode="decimal" defaultValue={defaults.costPerM2 ?? ""} className={input} /></label>
      </div>
      <label className="flex items-center gap-2"><input type="checkbox" name="available" defaultChecked={defaults.available ?? true} /> متاح</label>
    </ActionForm>
  );
}
