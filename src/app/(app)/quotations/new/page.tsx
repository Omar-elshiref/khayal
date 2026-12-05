import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listDoneInspections } from "@/services/quotation.service";
import { listSellableFabrics } from "@/services/fabric.service";
import { db } from "@/lib/db";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { toCairoLocalInput } from "@/lib/time";
import { emptyInitial, emptyLine } from "@/lib/quotation-ui";
import { INSPECTION_TYPE } from "@/lib/labels";
import { QuotationEditor } from "../QuotationEditor";

export const dynamic = "force-dynamic";

export default async function NewQuotation({ searchParams }: { searchParams: Promise<{ customer?: string; inspection?: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "quotation:create")) redirect("/quotations");
  const { customer: customerId, inspection } = await searchParams;

  if (!customerId) {
    const customers = await db.customer.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { id: true, name: true, phone: true } });
    return (
      <>
        <h1 className="font-display text-3xl">عرض سعر جديد</h1>
        <form className="mt-6 grid gap-4 max-w-md">
          <label className="grid gap-1">العميل
            <select name="customer" required defaultValue="" className="rounded-md border px-3 py-2.5 bg-white text-brown-900">
              <option value="" disabled>اختار العميل</option>
              {customers.map(c => <option key={c.id} value={c.id}>{c.name} — {c.phone}</option>)}
            </select>
          </label>
          <button className="justify-self-start rounded-md bg-brown-900 text-gold-500 px-4 py-2">التالي</button>
        </form>
      </>
    );
  }

  const customer = await db.customer.findUnique({ where: { id: customerId }, select: { id: true, name: true } });
  if (!customer) redirect("/quotations/new");
  const done = await listDoneInspections(customerId);

  if (!inspection && done.length > 0) {
    return (
      <>
        <h1 className="font-display text-3xl">عرض سعر لـ {customer.name}</h1>
        <p className="mt-2 opacity-70">اختار المعاينة اللي هتبني عليها العرض عشان المقاسات تتنقل لوحدها.</p>
        <ul className="mt-6 grid gap-3 max-w-md">
          {done.map(i => (
            <li key={i.id}><Link href={`/quotations/new?customer=${customerId}&inspection=${i.id}`} className="block rounded-md border p-4 hover:bg-gold-100 hover:text-brown-900" style={{ borderColor: "var(--line)" }}>
              {INSPECTION_TYPE[i.type]} رقم {i.number.toLocaleString("ar-EG")} · {i.measurements.length.toLocaleString("ar-EG")} مقاس
            </Link></li>
          ))}
          <li><Link href={`/quotations/new?customer=${customerId}&inspection=none`} className="block rounded-md border p-4" style={{ borderColor: "var(--line)" }}>عرض من الصفر من غير معاينة</Link></li>
        </ul>
      </>
    );
  }

  const chosen = inspection && inspection !== "none" ? done.find(i => i.id === inspection) : undefined;
  if (inspection && inspection !== "none" && !chosen) redirect(`/quotations/new?customer=${customerId}`);

  const valid = toCairoLocalInput(new Date(Date.now() + 14 * 86400000)).slice(0, 10);
  const lines = chosen?.measurements.length
    ? chosen.measurements.map(m => emptyLine(m.label, String(Number(m.widthM)), String(Number(m.heightM))))
    : [emptyLine()];
  const credit = chosen && chosen.feePaid && !chosen.feeWaived ? Number(chosen.fee) : 0;
  const fabrics = (await listSellableFabrics()).map(f => ({ ...f, pricePerM2: Number(f.pricePerM2) }));

  return (
    <>
      <h1 className="font-display text-3xl">عرض سعر لـ {customer.name}</h1>
      {chosen && <p className="mt-2 opacity-70">المقاسات اتنقلت من المعاينة رقم {chosen.number.toLocaleString("ar-EG")}. اختار كود القماش لكل ستارة.</p>}
      <div className="mt-6">
        <QuotationEditor quotationId="new" customerId={customer.id} inspectionId={chosen?.id ?? null} fabrics={fabrics} initial={emptyInitial(valid, lines)} inspectionCredit={credit} />
      </div>
    </>
  );
}
