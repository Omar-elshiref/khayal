import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getCustomer } from "@/services/customer.service";
import Link from "next/link";
import { can } from "@/lib/rbac";
import { CustomerForm } from "../CustomerForm";
import { NoteForm } from "./Note";
import { updateCustomerAction } from "../actions";

export const dynamic = "force-dynamic";

const fmt = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(me as any, "customer:manage")) redirect("/dashboard");
  const { id } = await params;
  const c = await getCustomer(id);
  if (!c) notFound();
  const stats = [
    { label: "طلبات المعاينة", value: c._count.inspections },
    { label: "عروض الأسعار", value: c._count.quotations },
    { label: "الأوردرات", value: c._count.orders },
  ];
  return (
    <>
      <h1 className="font-display text-3xl">{c.name}</h1>
      <p className="mt-1 opacity-70">
        <span dir="ltr">{c.phone}</span> · أول تعامل {fmt.format(c.createdAt)}
        {c.salesRepId && c.names[c.salesRepId] ? ` · المسؤول: ${c.names[c.salesRepId]}` : ""}
        {c.mapUrl && <> · <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="underline">الموقع على الخريطة</a></>}
      </p>

      {can(me as any, "inspection:create") && (
        <Link href={`/inspections/new?customer=${c.id}`} className="mt-5 inline-block rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">طلب معاينة جديد للعميل ده</Link>
      )}
      {can(me as any, "quotation:create") && (
        <Link href={`/quotations/new?customer=${c.id}`} className="mt-5 ms-3 inline-block rounded-md border border-brown-900 px-4 py-2">عرض سعر جديد للعميل ده</Link>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-3 max-w-2xl">
        {stats.map(s => (
          <div key={s.label} className="rounded-lg border p-4" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <p className="text-sm opacity-70">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold">{s.value.toLocaleString("ar-EG")}</p>
          </div>
        ))}
      </div>

      <section className="mt-10"><h2 className="font-medium mb-3">بيانات العميل</h2>
        <CustomerForm action={updateCustomerAction.bind(null, c.id)} submitLabel="حفظ التعديلات" defaults={c} />
      </section>

      <section className="mt-10"><h2 className="font-medium mb-3">سجل التواصل</h2>
        <NoteForm id={c.id} />
        <ul className="mt-5 grid gap-3 max-w-xl">
          {c.contactLog.map(l => (
            <li key={l.id} className="rounded-md border p-3" style={{ borderColor: "var(--line)" }}>
              <p>{l.note}</p>
              <p className="mt-1 text-sm opacity-60">{c.names[l.byUserId] ?? "—"} · {fmt.format(l.createdAt)}</p>
            </li>
          ))}
          {c.contactLog.length === 0 && <li className="opacity-70">مفيش تواصل متسجّل لسه.</li>}
        </ul>
      </section>
    </>
  );
}
