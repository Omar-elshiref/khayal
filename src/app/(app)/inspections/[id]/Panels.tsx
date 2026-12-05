"use client";
import { ActionForm } from "@/components/ActionForm";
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

export function AssignForm({ id, technicians, current }: { id: string; technicians: { id: string; name: string }[]; current: string }) {
  return (
    <ActionForm action={assignAction.bind(null, id)} submit="إسناد" secondary>
      <label className="grid gap-1">الفني
        <select name="technicianId" defaultValue={current} required className={input}>
          <option value="" disabled>اختار الفني</option>
          {technicians.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </label>
    </ActionForm>
  );
}

export function TransitionForm({ id, to, reasonRequired }: { id: string; to: InspectionStatusKey; reasonRequired?: boolean }) {
  return (
    <ActionForm action={transitionAction.bind(null, id, to)} submit={INSPECTION_STATUS[to].label} secondary={to !== "CONFIRMED" && to !== "DONE"} className="grid gap-2">
      {reasonRequired && <input name="reason" required placeholder="السبب" className={input} />}
    </ActionForm>
  );
}

export function MeasurementForm({ id }: { id: string }) {
  return (
    <ActionForm action={addMeasurementAction.bind(null, id)} submit="إضافة المقاس" className="grid gap-3 max-w-xl">
      <label className="grid gap-1">الغرفة / الشباك<input name="label" required placeholder="ريسبشن - شباك 1" className={input} /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">العرض (متر)<input name="widthM" required inputMode="decimal" className={input} /></label>
        <label className="grid gap-1">الارتفاع (متر)<input name="heightM" required inputMode="decimal" className={input} /></label>
      </div>
      <label className="grid gap-1">ملاحظات فنية<input name="notes" className={input} /></label>
    </ActionForm>
  );
}

export function DeleteMeasurement({ id, measurementId }: { id: string; measurementId: string }) {
  return <ActionForm action={deleteMeasurementAction.bind(null, id, measurementId)} submit="مسح" secondary className="grid" />;
}

export function FeePaidButton({ id }: { id: string }) {
  return <ActionForm action={markFeePaidAction.bind(null, id)} submit="تسجيل إنه اتدفع" secondary className="grid" />;
}
