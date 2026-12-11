"use client";
import { ActionForm } from "@/components/ActionForm";
import { scheduleInstallAction, transitionInstallAction } from "../actions";
import { INSTALL_STATUS, type InstallStatusKey } from "@/lib/labels";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export const ScheduleInstallForm = ({ id, current }: { id: string; current: string }) => (
  <ActionForm action={scheduleInstallAction.bind(null, id)} submit="حفظ الموعد" secondary>
    <label className="grid gap-1">الموعد (بتوقيت مصر)<input type="datetime-local" name="scheduledAt" defaultValue={current} required className={input} /></label>
  </ActionForm>
);

const LABEL: Partial<Record<InstallStatusKey, string>> = {
  WAITING: "تأكيد الموعد مع العميل", IN_PROGRESS: "وصلت الموقع وبدأت التركيب", DONE: "تأكيد إتمام التركيب بالكامل",
  FAILED: "تعذر التركيب", POSTPONED: "تأجيل",
};

export function InstallTransitionForm({ id, to, reasonRequired }: { id: string; to: InstallStatusKey; reasonRequired?: boolean }) {
  return (
    <ActionForm action={transitionInstallAction.bind(null, id, to)} submit={LABEL[to] ?? INSTALL_STATUS[to].label} secondary={to !== "DONE" && to !== "IN_PROGRESS" && to !== "WAITING"} className="grid gap-2">
      {reasonRequired && <input name="reason" required placeholder="السبب" className={input} />}
      {(to === "DONE" || to === "FAILED") && <textarea name="notes" rows={2} placeholder="ملاحظات فنية (اختياري)" className={input} />}
    </ActionForm>
  );
}
