import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getInspection, listTechnicians, techName } from "@/services/inspection.service";
import { listSuppliers } from "@/services/supplier.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { inspectionMachine } from "@/lib/workflow";
import { INSPECTION_STATUS, INSPECTION_TYPE, type InspectionStatusKey } from "@/lib/labels";
import { describeActivity } from "@/lib/timeline";
import { fmtDateTime, toCairoLocalInput } from "@/lib/time";
import { idNum } from "@/lib/format";
import { PrintLink } from "@/components/print/PrintLink";
import { Badge } from "@/components/Badge";
import { ScheduleForm, AssignForm, TransitionForm, MeasurementForm, DeleteMeasurement, FeePaidButton } from "./Panels";

export const dynamic = "force-dynamic";

const EDITABLE = ["NEW", "SCHEDULED", "ASSIGNED", "CONFIRMED", "POSTPONED", "NOT_DONE"];
const printLink = "rounded-md border border-brown-900 px-3 py-1.5 text-sm";

export default async function InspectionPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  const { id } = await params;
  const i = await getInspection(actor, id);
  if (!i) notFound();

  const status = i.status as InspectionStatusKey;
  const sales = can(actor, "inspection:create");
  const buyer = can(actor, "inspection:assign");
  const ownerOrAdmin = actor.role === "ADMIN" || i.technicianId === actor.id;
  const buttons = (inspectionMachine[status] ?? [])
    .filter(t => can(actor, t.permission) && (t.permission !== "inspection:execute" || ownerOrAdmin))
    .filter((t, k, a) => a.findIndex(x => x.to === t.to) === k);
  const editable = EDITABLE.includes(status);
  const canMeasure = i.type === "MEASUREMENT" && (sales || (can(actor, "inspection:execute") && ownerOrAdmin)) && (status === "CONFIRMED" || status === "DONE");
  const [technicians, suppliers] = buyer && editable ? await Promise.all([listTechnicians(), listSuppliers()]) : [[], []];
  const tech = techName(i, i.names);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">{INSPECTION_TYPE[i.type]} رقم {idNum(i.number)}</h1>
        <Badge {...INSPECTION_STATUS[status]} />
        <PrintLink href={`/print/inspection/${i.id}`} label="الطلب" />
        {i.type === "MEASUREMENT" && <PrintLink href={`/print/measurements/${i.id}`} label="نموذج المقاسات" />}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`/print/inspection/${i.id}`} target="_blank" rel="noopener noreferrer" className={printLink}>طباعة الطلب</a>
        {i.type === "MEASUREMENT" && <a href={`/print/measurements/${i.id}`} target="_blank" rel="noopener noreferrer" className={printLink}>نموذج المقاسات</a>}
      </div>
      <dl className="mt-5 grid gap-x-10 gap-y-2 sm:grid-cols-2 max-w-3xl">
        <div><dt className="text-sm opacity-60">العميل</dt><dd>{can(actor, "customer:manage") ? <Link className="underline" href={`/customers/${i.customer.id}`}>{i.customer.name}</Link> : i.customer.name} · <span dir="ltr">{i.customer.phone}</span></dd></div>
        <div><dt className="text-sm opacity-60">العنوان</dt><dd>{i.customer.address}{i.customer.mapUrl && <> · <a className="underline" target="_blank" rel="noopener noreferrer" href={i.customer.mapUrl}>الخريطة</a></>}</dd></div>
        <div><dt className="text-sm opacity-60">الموعد مع العميل</dt><dd>{i.scheduledAt ? fmtDateTime.format(i.scheduledAt) : "لسه ما اتحددش"}</dd></div>
        <div><dt className="text-sm opacity-60">الفني</dt><dd>{tech ?? "لسه ما اتحددش"}{buyer && i.supplier ? ` (المورد: ${i.supplier.name})` : ""}{buyer && i.externalTechPhone ? <> · <span dir="ltr">{i.externalTechPhone}</span></> : null}</dd></div>
        <div><dt className="text-sm opacity-60">موظف المبيعات</dt><dd>{i.names[i.salesRepId] ?? "—"}</dd></div>
        <div><dt className="text-sm opacity-60">سعر الزيارة</dt><dd>{i.feeWaived ? "مجانية" : `${Number(i.fee).toLocaleString("ar-EG")} جنيه — ${i.feePaid ? "اتدفع" : "لسه"}`}</dd></div>
        {i.notes && <div className="sm:col-span-2"><dt className="text-sm opacity-60">ملاحظات</dt><dd>{i.notes}</dd></div>}
        {i.cancelReason && <div className="sm:col-span-2"><dt className="text-sm opacity-60">سبب الإلغاء</dt><dd>{i.cancelReason}</dd></div>}
      </dl>

      {(sales || can(actor, "payment:record")) && !i.feeWaived && Number(i.fee) > 0 && !i.feePaid && <div className="mt-4"><FeePaidButton id={i.id} /></div>}

      {status === "DONE" && sales && can(actor, "quotation:create") && (
        <p className="mt-6 rounded-md border p-3 max-w-3xl" style={{ borderColor: "var(--color-gold-500)" }}>
          الزيارة اتنفذت. {i.type === "MEASUREMENT" ? "سجّل المقاسات واللون والنوع تحت، وبعدين " : ""}
          <Link className="underline" href={`/quotations/new?customer=${i.customer.id}&inspection=${i.id}`}>اعمل عرض السعر</Link>.
        </p>
      )}

      {(sales || buyer) && editable && (
        <section className="mt-10 grid gap-8 sm:grid-cols-2 max-w-3xl">
          <div><h2 className="font-medium mb-3">الموعد</h2><ScheduleForm id={i.id} current={i.scheduledAt ? toCairoLocalInput(i.scheduledAt) : ""} /></div>
          {buyer && (
            <div><h2 className="font-medium mb-3">الفني</h2>
              {i.scheduledAt
                ? <AssignForm id={i.id} technicians={technicians} suppliers={suppliers} current={{ source: i.techSource, technicianId: i.technicianId, supplierId: i.supplierId, name: i.externalTechName, phone: i.externalTechPhone }} />
                : <p className="opacity-70">المبيعات لسه ما حددتش الموعد مع العميل.</p>}
            </div>
          )}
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

      {i.type === "MEASUREMENT" && (
        <section className="mt-10">
          <h2 className="font-medium mb-3">المقاسات</h2>
          {i.measurements.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border max-w-3xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
              <table className="w-full text-right">
                <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
                  {["الغرفة / الشباك", "العرض (م)", "الارتفاع (م)", "النوع", "اللون", "ملاحظات", ""].map(h => <th key={h} className="p-3 font-medium">{h}</th>)}
                </tr></thead>
                <tbody>
                  {i.measurements.map(m => (
                    <tr key={m.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                      <td className="p-3">{m.label}</td>
                      <td className="p-3">{Number(m.widthM).toLocaleString("ar-EG")}</td>
                      <td className="p-3">{Number(m.heightM).toLocaleString("ar-EG")}</td>
                      <td className="p-3">{m.curtainType}</td><td className="p-3">{m.color}</td>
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
      )}

      <section className="mt-10 max-w-3xl">
        <h2 className="font-medium mb-3">سجل الحركة</h2>
        <ol className="grid gap-3 border-s ps-5" style={{ borderColor: "var(--color-gold-500)" }}>
          {i.activities.map(a => (
            <li key={a.id}>
              <p>{describeActivity(a)}</p>
              {a.reason && <p className="text-sm opacity-80">السبب: {a.reason}</p>}
              <p className="text-sm opacity-60">{i.names[a.userId] ?? "—"} · {fmtDateTime.format(a.createdAt)}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
