import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getInspection, listTechnicians } from "@/services/inspection.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { inspectionMachine } from "@/lib/workflow";
import { INSPECTION_STATUS, INSPECTION_TYPE, type InspectionStatusKey } from "@/lib/labels";
import { fmtDateTime, toCairoLocalInput } from "@/lib/time";
import { Badge } from "@/components/Badge";
import { ScheduleForm, AssignForm, TransitionForm, MeasurementForm, DeleteMeasurement, FeePaidButton } from "./Panels";

export const dynamic = "force-dynamic";

const EDITABLE = ["NEW", "SCHEDULED", "ASSIGNED", "CONFIRMED", "POSTPONED", "NOT_DONE"];
const st = (s: string | null | undefined) => (s && s in INSPECTION_STATUS ? INSPECTION_STATUS[s as InspectionStatusKey].label : s ?? "");

export default async function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  const { id } = await params;
  const i = await getInspection(actor, id);
  if (!i) notFound();

  const status = i.status as InspectionStatusKey;
  const isOwnerOrAdmin = actor.role === "ADMIN" || i.technicianId === actor.id;
  const buttons = (inspectionMachine[status] ?? []).filter(t =>
    can(actor, t.permission) && (t.permission !== "inspection:execute" || isOwnerOrAdmin));
  const technicians = can(actor, "inspection:assign") ? await listTechnicians() : [];
  const editable = EDITABLE.includes(status);
  const canMeasure = can(actor, "inspection:execute") && isOwnerOrAdmin && status === "CONFIRMED";

  const describe = (a: (typeof i.activities)[number]) => {
    switch (a.action) {
      case "create": return `إنشاء الطلب (${st(a.toState)})`;
      case "schedule": return "تحديد الموعد";
      case "reschedule": return "إعادة جدولة الموعد";
      case "assign": return `إسناد للفني ${i.names[a.note ?? ""] ?? ""}`;
      case "transition": return `${st(a.fromState)} ← ${st(a.toState)}`;
      case "measurement-add": return `تسجيل مقاس: ${a.note}`;
      case "measurement-delete": return `مسح مقاس: ${a.note}`;
      case "fee-paid": return "تسجيل دفع سعر المعاينة";
      default: return a.action;
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">{INSPECTION_TYPE[i.type]} رقم {i.number.toLocaleString("ar-EG")}</h1>
        <Badge {...INSPECTION_STATUS[status]} />
      </div>
      <dl className="mt-5 grid gap-x-10 gap-y-2 sm:grid-cols-2 max-w-3xl">
        <div><dt className="text-sm opacity-60">العميل</dt><dd>{can(actor, "customer:manage") ? <Link className="underline" href={`/customers/${i.customer.id}`}>{i.customer.name}</Link> : i.customer.name} · <span dir="ltr">{i.customer.phone}</span></dd></div>
        <div><dt className="text-sm opacity-60">العنوان</dt><dd>{i.customer.address}{i.customer.mapUrl && <> · <a className="underline" target="_blank" rel="noopener noreferrer" href={i.customer.mapUrl}>الخريطة</a></>}</dd></div>
        <div><dt className="text-sm opacity-60">الموعد</dt><dd>{i.scheduledAt ? fmtDateTime.format(i.scheduledAt) : "لسه ما اتحددش"}</dd></div>
        <div><dt className="text-sm opacity-60">الفني</dt><dd>{i.technicianId ? i.names[i.technicianId] : "لسه ما اتسندش"}</dd></div>
        <div><dt className="text-sm opacity-60">موظف المبيعات</dt><dd>{i.names[i.salesRepId] ?? "—"}</dd></div>
        <div><dt className="text-sm opacity-60">السعر</dt><dd>{i.feeWaived ? "مجانية" : `${Number(i.fee).toLocaleString("ar-EG")} جنيه — ${i.feePaid ? "اتدفع" : "لسه"}`}</dd></div>
        {i.notes && <div className="sm:col-span-2"><dt className="text-sm opacity-60">ملاحظات</dt><dd>{i.notes}</dd></div>}
        {i.cancelReason && <div className="sm:col-span-2"><dt className="text-sm opacity-60">سبب الإلغاء</dt><dd>{i.cancelReason}</dd></div>}
      </dl>

      {can(actor, "payment:record") && !i.feeWaived && Number(i.fee) > 0 && !i.feePaid && (
        <div className="mt-4"><FeePaidButton id={i.id} /></div>
      )}

      {(can(actor, "inspection:create") || can(actor, "inspection:assign")) && editable && (
        <section className="mt-10 grid gap-8 sm:grid-cols-2 max-w-3xl">
          {can(actor, "inspection:create") && <div><h2 className="font-medium mb-3">الموعد</h2><ScheduleForm id={i.id} current={i.scheduledAt ? toCairoLocalInput(i.scheduledAt) : ""} /></div>}
          {can(actor, "inspection:assign") && <div><h2 className="font-medium mb-3">الفني</h2><AssignForm id={i.id} technicians={technicians} current={i.technicianId ?? ""} /></div>}
        </section>
      )}

      {buttons.length > 0 && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">الإجراءات</h2>
          <div className="flex flex-wrap items-start gap-4">
            {buttons.map(t => <TransitionForm key={t.to} id={i.id} to={t.to as InspectionStatusKey} reasonRequired={t.reasonRequired} />)}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-medium mb-3">المقاسات</h2>
        {i.measurements.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border max-w-3xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <table className="w-full text-right">
              <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
                {["الغرفة / الشباك", "العرض (م)", "الارتفاع (م)", "ملاحظات", ""].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
              </tr></thead>
              <tbody>
                {i.measurements.map(m => (
                  <tr key={m.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                    <td className="p-3">{m.label}</td>
                    <td className="p-3">{Number(m.widthM).toLocaleString("ar-EG")}</td>
                    <td className="p-3">{Number(m.heightM).toLocaleString("ar-EG")}</td>
                    <td className="p-3 opacity-80">{m.notes}</td>
                    <td className="p-3">{canMeasure && <DeleteMeasurement id={i.id} measurementId={m.id} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="opacity-70">لسه مفيش مقاسات.</p>}
        {canMeasure && <div className="mt-5"><MeasurementForm id={i.id} /></div>}
      </section>

      <section className="mt-10 max-w-3xl">
        <h2 className="font-medium mb-3">سجل الحركة</h2>
        <ol className="grid gap-3 border-s ps-5" style={{ borderColor: "var(--color-gold-500)" }}>
          {i.activities.map(a => (
            <li key={a.id}>
              <p>{describe(a)}</p>
              {a.reason && <p className="text-sm opacity-80">السبب: {a.reason}</p>}
              <p className="text-sm opacity-60">{i.names[a.userId] ?? "—"} · {fmtDateTime.format(a.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
