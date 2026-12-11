import { idNum } from "@/lib/format";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getQuotation } from "@/services/quotation.service";
import { listSellableFabrics } from "@/services/fabric.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { toCairoLocalInput } from "@/lib/time";
import type { EditorInitial, DiscountKind } from "@/lib/quotation-ui";
import { QuotationEditor } from "../../QuotationEditor";

export const dynamic = "force-dynamic";

const s = (v: unknown) => (Number(v) === 0 ? "" : String(Number(v)));

export default async function EditQuotation({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "quotation:create")) redirect("/quotations");
  const { id } = await params;
  const q = await getQuotation(id);
  if (!q) notFound();
  if (q.status !== "DRAFT") redirect(`/quotations/${id}`);

  const initial: EditorInitial = {
    validUntil: q.validUntil ? toCairoLocalInput(q.validUntil).slice(0, 10) : "",
    installationCost: s(q.installationCost), installationFree: q.installationFree, accessoriesCost: s(q.accessoriesCost),
    transportCost: s(q.transportCost), otherCosts: s(q.otherCosts),
    orderDiscountType: q.orderDiscountType as DiscountKind, orderDiscountValue: s(q.orderDiscountValue),
    lines: q.lines.map(l => ({
      room: l.room, fabricCode: l.fabricCode, curtainType: l.curtainType, color: l.color ?? "",
      widthM: String(Number(l.widthM)), heightM: String(Number(l.heightM)), quantity: String(l.quantity), pricePerM2: String(Number(l.pricePerM2)),
      discountType: l.discountType as DiscountKind, discountValue: s(l.discountValue),
    })),
  };
  const fabrics = (await listSellableFabrics()).map(f => ({ ...f, pricePerM2: Number(f.pricePerM2) }));
  return (
    <>
      <h1 className="font-display text-3xl">تعديل عرض سعر {idNum(q.number)} (نسخة {q.version.toLocaleString("ar-EG")})</h1>
      {q.changeNote && <p className="mt-2 opacity-80">التعديل المطلوب: {q.changeNote}</p>}
      <div className="mt-6">
        <QuotationEditor quotationId={q.id} kind={q.kind} customerId={q.customerId} inspectionId={q.inspectionId} fabrics={fabrics} initial={initial} inspectionCredit={Number(q.inspectionCredit)} />
      </div>
    </>
  );
}
