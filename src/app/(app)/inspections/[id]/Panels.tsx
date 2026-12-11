"use client";
import { ActionForm } from "@/components/ActionForm";
import { TechAssignForm, type TechCurrent } from "@/components/TechAssignForm";
import { scheduleAction, assignAction, transitionAction, addMeasurementAction, deleteMeasurementAction, markFeePaidAction } from "../actions";
import { INSPECTION_STATUS, type InspectionStatusKey } from "@/lib/labels";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export function ScheduleForm({ id, current }: { id: string; current: string }) {
  return (
    <ActionForm action={scheduleAction.bind(null, id)} submit="حفظ الموعد" secondary>
      <label className="grid gap-1">الموعد (بتوقيت مصر)<input type="datetime-local" name="scheduledAt" defaultValue={current} required className={input} /></label>
    </ActionForm>
  );
}

export function AssignForm({ id, technicians, suppliers, current }: {
  id: string; technicians: { id: string; name: string }[]; suppliers: { id: string; name: string }[]; current: TechCurrent;
}) {
  return <TechAssignForm action={assignAction.bind(null, id)} technicians={technicians} suppliers={suppliers} current={current} />;
}

const LABEL: Partial<Record<InspectionStatusKey, string>> = {
  CONFIRMED: "تأكيد الموعد مع الفني", DONE: "تمت الزيارة", NOT_DONE: "الزيارة ماتمتش", POSTPONED: "تأجيل", CANCELLED: "إلغاء الطلب",
};

export function TransitionForm({ id, to, reasonRequired }: { id: string; to: InspectionStatusKey; reasonRequired?: boolean }) {
  return (
    <ActionForm action={transitionAction.bind(null, id, to)} submit={LABEL[to] ?? INSPECTION_STATUS[to].label} secondary={to !== "CONFIRMED" && to !== "DONE"} className="grid gap-2">
      {reasonRequired && <input name="reason" required placeholder="السبب" className={input} />}
    </ActionForm>
  );
}

export function MeasurementForm({ id }: { id: string }) {
  return (
    <ActionForm action={addMeasurementAction.bind(null, id)} submit="إضافة للمقاسات" className="grid gap-3 max-w-xl">
      <label className="grid gap-1">الغرفة / الشباك<input name="label" required placeholder="ريسبشن - شباك 1" className={input} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">العرض (متر)<input name="widthM" required inputMode="decimal" className={input} /></label>
        <label className="grid gap-1">الارتفاع (متر)<input name="heightM" required inputMode="decimal" className={input} /></label>
        <label className="grid gap-1">نوع الستارة<input name="curtainType" className={input} /></label>
        <label className="grid gap-1">اللون<input name="color" className={input} /></label>
      </div>
      <label className="grid gap-1">ملاحظات<input name="notes" className={input} /></label>
    </ActionForm>
  );
}

export function DeleteMeasurement({ id, measurementId }: { id: string; measurementId: string }) {
  return <ActionForm action={deleteMeasurementAction.bind(null, id, measurementId)} submit="مسح" secondary className="grid" />;
}

export function FeePaidButton({ id }: { id: string }) {
  return <ActionForm action={markFeePaidAction.bind(null, id)} submit="تسجيل إن سعر الزيارة اتدفع" secondary className="grid" />;
}
