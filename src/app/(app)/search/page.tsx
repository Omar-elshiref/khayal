import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { searchAll } from "@/services/search.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { ORDER_STATUS, QUOTATION_STATUS, INSPECTION_STATUS, PO_STATUS, INSTALL_STATUS, REQUEST_KIND_LABEL } from "@/lib/labels";
import { Badge } from "@/components/Badge";

export const dynamic = "force-dynamic";

const id = (n: number) => n.toLocaleString("ar-EG", { useGrouping: false });
const row = { borderColor: "var(--line)", background: "var(--surface)" } as const;

function Group({ title, children, count }: { title: string; children: React.ReactNode; count: number }) {
  if (count === 0) return null;
  return <section className="mt-8"><h2 className="font-medium mb-2">{title}</h2><ul className="grid gap-2 max-w-3xl">{children}</ul></section>;
}
const Li = ({ children }: { children: React.ReactNode }) => <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3" style={row}>{children}</li>;

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  const { q = "" } = await searchParams;
  const r = await searchAll(actor, q);
  const prices = can(actor, "order:convert") || can(actor, "finance:view");
  const total = r ? Object.values(r).reduce((s, a) => s + a.length, 0) : 0;
  return (
    <>
      <h1 className="font-display text-3xl">البحث</h1>
      <form className="mt-5 flex gap-2 max-w-xl">
        <input name="q" defaultValue={q} autoFocus placeholder="رقم أوردر، موبايل عميل، اسم، رقم عرض، رقم أوردر المورد، كود قماش" className="flex-1 rounded-md border px-3 py-2.5 bg-white text-brown-900" />
        <button className="rounded-md bg-brown-900 text-gold-500 px-5">بحث</button>
      </form>
      {r && total === 0 && <p className="mt-6 opacity-70">مفيش نتايج لـ "{q}".</p>}
      {r && (
        <>
          <Group title="العملاء" count={r.customers.length}>
            {r.customers.map(c => <Li key={c.id}><Link className="underline" href={`/customers/${c.id}`}>{c.name}</Link><span dir="ltr">{c.phone}</span></Li>)}
          </Group>
          <Group title="الأوردرات" count={r.orders.length}>
            {r.orders.map(o => (
              <Li key={o.id}>
                <Link className="underline" href={`/orders/${o.id}`}>أوردر {id(o.number)} — {o.customer.name}</Link>
                <span className="text-sm opacity-70">{REQUEST_KIND_LABEL[o.kind]}</span>
                <Badge {...ORDER_STATUS[o.status]} />
                <span className="flex gap-3 text-sm">
                  {prices && <a className="underline" target="_blank" rel="noopener noreferrer" href={`/print/invoice/${o.id}`}>الفاتورة</a>}
                  {o.warranty && <a className="underline" target="_blank" rel="noopener noreferrer" href={`/print/warranty/${o.id}`}>الضمان</a>}
                </span>
              </Li>
            ))}
          </Group>
          <Group title="عروض الأسعار" count={r.quotations.length}>
            {r.quotations.map(x => <Li key={x.id}><Link className="underline" href={`/quotations/${x.id}`}>عرض {id(x.number)} / نسخة {x.version.toLocaleString("ar-EG")} — {x.customer.name}</Link><Badge {...QUOTATION_STATUS[x.status]} /></Li>)}
          </Group>
          <Group title="الزيارات (رفع مقاسات / معاينة)" count={r.inspections.length}>
            {r.inspections.map(x => <Li key={x.id}><Link className="underline" href={`/inspections/${x.id}`}>زيارة {id(x.number)} — {x.customer.name}</Link><Badge {...INSPECTION_STATUS[x.status]} /></Li>)}
          </Group>
          <Group title="أوامر الشراء" count={r.purchases.length}>
            {r.purchases.map(x => (
              <Li key={x.id}>
                <Link className="underline" href={`/purchasing/${x.id}`}>أمر شراء {id(x.number)} — أوردر {id(x.order.number)} ({x.order.customer.name})</Link>
                <span className="text-sm opacity-70">{x.supplier?.name ?? "المورد لسه ما اتحددش"}{x.supplierOrderNo ? ` · أوردر المورد ${x.supplierOrderNo}` : ""}</span>
                <Badge {...PO_STATUS[x.status]} />
              </Li>
            ))}
          </Group>
          <Group title="التركيبات" count={r.installations.length}>
            {r.installations.map(x => <Li key={x.id}><Link className="underline" href={`/installations/${x.id}`}>تركيب {id(x.number)} — أوردر {id(x.order.number)} ({x.order.customer.name})</Link><Badge {...INSTALL_STATUS[x.status]} /></Li>)}
          </Group>
          <Group title="الأقمشة" count={r.fabrics.length}>
            {r.fabrics.map(f => <Li key={f.id}><Link className="underline" href={`/catalog/${f.id}`} dir="ltr">{f.code}</Link><span>{f.name}</span></Li>)}
          </Group>
          <Group title="الموردين" count={r.suppliers.length}>
            {r.suppliers.map(s => <Li key={s.id}><Link className="underline" href={`/suppliers/${s.id}`}>{s.name}</Link></Li>)}
          </Group>
        </>
      )}
    </>
  );
}
