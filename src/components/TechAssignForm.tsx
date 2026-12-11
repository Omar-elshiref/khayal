"use client";
import { useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import type { FormState } from "@/lib/form";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export interface TechCurrent { source?: "KHAYAL" | "SUPPLIER" | null; technicianId?: string | null; supplierId?: string | null; name?: string | null; phone?: string | null }

/** Purchasing chooses who goes: one of Khayal's technicians, or a technician from the supplier. */
export function TechAssignForm({ action, technicians, suppliers, current }: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  technicians: { id: string; name: string }[]; suppliers: { id: string; name: string }[]; current: TechCurrent;
}) {
  const [src, setSrc] = useState<"KHAYAL" | "SUPPLIER">(current.source ?? "KHAYAL");
  return (
    <ActionForm action={action} submit="حفظ الفني" secondary className="grid gap-3">
      <div className="flex gap-6">
        <label className="flex items-center gap-2"><input type="radio" name="source" value="KHAYAL" checked={src === "KHAYAL"} onChange={() => setSrc("KHAYAL")} /> فني من خيال</label>
        <label className="flex items-center gap-2"><input type="radio" name="source" value="SUPPLIER" checked={src === "SUPPLIER"} onChange={() => setSrc("SUPPLIER")} /> فني من المورد</label>
      </div>
      {src === "KHAYAL" ? (
        <select name="technicianId" defaultValue={current.technicianId ?? ""} required className={input}>
          <option value="" disabled>اختار الفني</option>
          {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      ) : (
        <>
          <select name="supplierId" defaultValue={current.supplierId ?? ""} required className={input}>
            <option value="" disabled>اختار المورد</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <input name="externalTechName" defaultValue={current.name ?? ""} required placeholder="اسم فني المورد" className={input} />
          <input name="externalTechPhone" defaultValue={current.phone ?? ""} placeholder="موبايل الفني (اختياري)" inputMode="tel" dir="ltr" className={`${input} text-left`} />
        </>
      )}
    </ActionForm>
  );
}
