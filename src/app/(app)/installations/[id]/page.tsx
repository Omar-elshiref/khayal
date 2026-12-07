import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getInstallation, listTechnicians } from "@/services/installation.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { installationMachine } from "@/lib/workflow";
import { INSTALL_STATUS, type InstallStatusKey } from "@/lib/labels";
import { describeActivity } from "@/lib/timeline";
import { fmtDateTime, toCairoLocalInput } from "@/lib/time";
import { Badge } from "@/components/Badge";
import { ScheduleInstallForm, AssignInstallForm, InstallTransitionForm } from "./Panels";

export const dynamic = "force-dynamic";

const EDITABLE = ["NOT_SCHEDULED", "SCHEDULED", "ASSIGNED", "WAITING", "POSTPONED", "FAILED"];

export default async function InstallationPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!can(actor, "installation:schedule") && !can(actor, "installation:execute")) redirect("/dashboard");
  const { id } = await params;
  const i = await getInstallation(actor, id);
  if (!i) notFound();

  const S = i.status as InstallStatusKey;
  const sched = can(actor, "installation:schedule");
  const ownerOrAdmin = actor.role === "ADMIN" || i.technicianId === actor.id;
  const buttons = (installationMachine[S] ?? []).filter(t => can(actor, t.permission) && (t.permission !== "installation:execute" || ownerOrAdmin));
  const technicians = sched ? await listTechnicians() : [];
  const c = i.order.customer;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">تركيب رقم {i.number.toLocaleString("ar-EG")}</h1>
        <Badge {...INSTALL_STATUS[S]} />
      </div>
      <dl className="mt-5 grid gap-x-10 gap-y-2 sm:grid-cols-2 max-w-3xl">
        <div><dt className="text-sm opacity-60">العميل</dt><dd>{c.name} · <span dir="ltr">{c.phone}</span>{c.phone2 && <> · <span dir="ltr">{c.phone2}</span></>}</dd></div>
        <div><dt className="text-sm opacity-60">العنوان</dt><dd>{c.address}{c.mapUrl && <> · <a className="underline" target="_blank" rel="noopener noreferrer" href={c.mapUrl}>الخريطة</a></>}</dd></div>
        <div><dt className="text-sm opacity-60">الموعد</dt><dd>{i.scheduledAt ? fmtDateTime.format(i.scheduledAt) : "لسه ما اتحددش"}</dd></div>
        <div><dt className="text-sm opacity-60">الفني</dt><dd>{i.technicianId ? i.names[i.technicianId] : "لسه ما اتسندش"}</dd></div>
        {sched && <div><dt className="text-sm opacity-60">الأوردر</dt><dd><Link className="underline" href={`/orders/${i.order.id}`}>رقم {i.order.number.toLocaleString("ar-EG")}</Link></dd></div>}
        {i.arrivedAt && <div><dt className="text-sm opacity-60">وقت الوصول</dt><dd>{fmtDateTime.format(i.arrivedAt)}</dd></div>}
        {i.finishedAt && <div><dt className="text-sm opacity-60">وقت الانتهاء</dt><dd>{fmtDateTime.format(i.finishedAt)}</dd></div>}
        {i.reason && (S === "POSTPONED" || S === "FAILED") && <div className="sm:col-span-2"><dt className="text-sm opacity-60">السبب</dt><dd>{i.reason}</dd></div>}
        {i.notes && <div className="sm:col-span-2"><dt className="text-sm opacity-60">الملاحظات</dt><dd className="whitespace-pre-line">{i.notes}</dd></div>}
      </dl>

      {(S === "POSTPONED" || S === "FAILED") && sched && (
        <p className="mt-4 rounded-md border p-3 max-w-3xl" style={{ borderColor: "var(--color-gold-500)" }}>التركيب ماتمش بالكامل. حدد موعد جديد من تحت.</p>
      )}

      {sched && EDITABLE.includes(S) && (
        <section className="mt-10 grid gap-8 sm:grid-cols-2 max-w-3xl">
          <div><h2 className="font-medium mb-3">الموعد</h2><ScheduleInstallForm id={i.id} current={i.scheduledAt ? toCairoLocalInput(i.scheduledAt) : ""} /></div>
          <div><h2 className="font-medium mb-3">الفني</h2><AssignInstallForm id={i.id} technicians={technicians} current={i.technicianId ?? ""} /></div>
        </section>
      )}

      {buttons.length > 0 && (
        <section className="mt-10"><h2 className="font-medium mb-3">الإجراءات</h2>
          <div className="flex flex-wrap items-start gap-4">
            {buttons.map(t => <InstallTransitionForm key={t.to} id={i.id} to={t.to as InstallStatusKey} reasonRequired={t.reasonRequired} />)}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-medium mb-3">الستائر المطلوب تركيبها</h2>
        <div className="overflow-x-auto rounded-lg border max-w-3xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          <table className="w-full text-right text-sm">
            <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
              {["الغرفة", "الكود", "النوع", "اللون", "العرض", "الارتفاع", "الكمية"].map(h => <th key={h} className="p-2.5 font-medium whitespace-nowrap">{h}</th>)}
            </tr></thead>
            <tbody>
              {i.order.quotation.lines.map(l => (
                <tr key={l.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                  <td className="p-2.5">{l.room}</td><td className="p-2.5" dir="ltr">{l.fabricCode}</td><td className="p-2.5">{l.curtainType}</td><td className="p-2.5">{l.color}</td>
                  <td className="p-2.5">{Number(l.widthM).toLocaleString("ar-EG")}</td><td className="p-2.5">{Number(l.heightM).toLocaleString("ar-EG")}</td><td className="p-2.5">{l.quantity.toLocaleString("ar-EG")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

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
