"use client";
import { useMemo, useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { saveQuotationAction } from "./actions";
import { calcLine, calcQuote } from "@/lib/pricing";
import { parseNum } from "@/lib/num";
import { egp, m2 } from "@/lib/format";
import { emptyLine, type EditorInitial, type EditorLine, type DiscountKind } from "@/lib/quotation-ui";

const input = "w-full rounded-md border px-2.5 py-2 bg-white text-brown-900";
const n = (s: string) => { const v = parseNum(s); return Number.isFinite(v) ? v : 0; };
const disc = (type: DiscountKind, value: string) => ({ type, value: n(value) });

export interface FabricOpt { code: string; name: string; curtainType: string; color: string | null; pricePerM2: number }

function DiscountInput({ type, value, onType, onValue }: { type: DiscountKind; value: string; onType: (t: DiscountKind) => void; onValue: (v: string) => void }) {
  return (
    <div className="flex gap-1.5">
      <select value={type} onChange={e => onType(e.target.value as DiscountKind)} className={`${input} w-28 shrink-0`}>
        <option value="NONE">بدون خصم</option><option value="FIXED">مبلغ</option><option value="PERCENT">نسبة %</option>
      </select>
      {type !== "NONE" && <input value={value} onChange={e => onValue(e.target.value)} inputMode="decimal" placeholder={type === "PERCENT" ? "%" : "جنيه"} className={input} />}
    </div>
  );
}

export function QuotationEditor({ quotationId, kind, customerId, inspectionId, fabrics, initial, inspectionCredit }: {
  quotationId: string; kind: "CURTAINS" | "MAINTENANCE" | "ACCESSORY"; customerId: string; inspectionId: string | null; fabrics: FabricOpt[]; initial: EditorInitial; inspectionCredit: number;
}) {
  const [lines, setLines] = useState<EditorLine[]>(initial.lines);
  const piece = kind !== "CURTAINS"; // maintenance / accessories are priced per item, not per m²
  const [x, setX] = useState({ ...initial, lines: undefined });
  const set = (i: number, patch: Partial<EditorLine>) => setLines(ls => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));

  function pickFabric(i: number, code: string) {
    const f = fabrics.find(f => f.code.toLowerCase() === code.trim().toLowerCase());
    set(i, f ? { fabricCode: f.code, curtainType: f.curtainType, color: f.color ?? "", pricePerM2: String(f.pricePerM2) } : { fabricCode: code });
  }

  const preview = useMemo(() => {
    const valid = lines.filter(l => n(l.widthM) > 0 && n(l.heightM) > 0 && n(l.quantity) >= 1);
    try {
      return calcQuote({
        lines: valid.map(l => ({ widthM: n(l.widthM), heightM: n(l.heightM), quantity: n(l.quantity), pricePerM2: n(l.pricePerM2), discount: disc(l.discountType, l.discountValue), mode: piece ? "PIECE" : "AREA" })),
        installationCost: n(x.installationCost), installationFree: x.installationFree, accessoriesCost: n(x.accessoriesCost),
        transportCost: n(x.transportCost), otherCosts: n(x.otherCosts), orderDiscount: disc(x.orderDiscountType, x.orderDiscountValue), inspectionCredit,
      });
    } catch { return null; }
  }, [lines, x, inspectionCredit]);

  const lineTotal = (l: EditorLine) => {
    try { return calcLine({ widthM: n(l.widthM), heightM: n(l.heightM), quantity: n(l.quantity), pricePerM2: n(l.pricePerM2), discount: disc(l.discountType, l.discountValue), mode: piece ? "PIECE" : "AREA" }); } catch { return null; }
  };

  const payload = JSON.stringify({
    kind, customerId, inspectionId, validUntil: x.validUntil, lines,
    installationCost: x.installationCost, installationFree: x.installationFree, accessoriesCost: x.accessoriesCost,
    transportCost: x.transportCost, otherCosts: x.otherCosts, orderDiscountType: x.orderDiscountType, orderDiscountValue: x.orderDiscountValue,
  });

  return (
    <ActionForm action={saveQuotationAction.bind(null, quotationId)} submit="حفظ المسودة" className="grid gap-8">
      <input type="hidden" name="payload" value={payload} />
      <datalist id="fabric-codes">{fabrics.map(f => <option key={f.code} value={f.code}>{f.name}</option>)}</datalist>

      <section className="grid gap-4">
        <h2 className="font-medium">{piece ? "البنود" : "الستائر"} ({lines.length})</h2>
        {lines.map((l, i) => {
          const c = lineTotal(l);
          return (
            <div key={i} className="rounded-lg border p-4 grid gap-3" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
              <div className="flex items-center justify-between">
                <strong>{piece ? "بند" : "ستارة"} {(i + 1).toLocaleString("ar-EG")}</strong>
                {lines.length > 1 && <button type="button" onClick={() => setLines(ls => ls.filter((_, k) => k !== i))} className="text-sm text-danger">مسح</button>}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="grid gap-1 text-sm">{piece ? "البند" : "الغرفة / المكان"}<input value={l.room} onChange={e => set(i, { room: e.target.value })} className={input} /></label>
                <label className="grid gap-1 text-sm">{piece ? "كود القطعة (اختياري)" : "كود القماش"}<input list={piece ? undefined : "fabric-codes"} value={l.fabricCode} onChange={e => pickFabric(i, e.target.value)} dir="ltr" className={`${input} text-left`} /></label>
                <label className="grid gap-1 text-sm">{piece ? "الوصف (اختياري)" : "نوع الستارة"}<input value={l.curtainType} onChange={e => set(i, { curtainType: e.target.value })} className={input} /></label>
                <label className={`grid gap-1 text-sm ${piece ? "hidden" : ""}`}>اللون<input value={l.color} onChange={e => set(i, { color: e.target.value })} className={input} /></label>
                <label className={`grid gap-1 text-sm ${piece ? "hidden" : ""}`}>العرض (م)<input value={l.widthM} onChange={e => set(i, { widthM: e.target.value })} inputMode="decimal" className={input} /></label>
                <label className={`grid gap-1 text-sm ${piece ? "hidden" : ""}`}>الارتفاع (م)<input value={l.heightM} onChange={e => set(i, { heightM: e.target.value })} inputMode="decimal" className={input} /></label>
                <label className="grid gap-1 text-sm">الكمية<input value={l.quantity} onChange={e => set(i, { quantity: e.target.value })} inputMode="numeric" className={input} /></label>
                <label className="grid gap-1 text-sm">{piece ? "سعر الوحدة" : "سعر المتر المربع"}<input value={l.pricePerM2} onChange={e => set(i, { pricePerM2: e.target.value })} inputMode="decimal" className={input} /></label>
                <div className="grid gap-1 text-sm sm:col-span-2">الخصم
                  <DiscountInput type={l.discountType} value={l.discountValue} onType={t => set(i, { discountType: t })} onValue={v => set(i, { discountValue: v })} />
                </div>
              </div>
              <p className="text-sm opacity-80">
                {c ? <>{piece ? null : <>المساحة {m2(c.areaM2)} · </>}الإجمالي <strong>{egp(c.total)}</strong></> : piece ? "اكتب الكمية والسعر عشان يتحسب الإجمالي" : "اكتب المقاسات والكمية عشان يتحسب الإجمالي"}
              </p>
            </div>
          );
        })}
        <button type="button" onClick={() => setLines(ls => [...ls, piece ? emptyLine("", "1", "1") : emptyLine()])} className="justify-self-start rounded-md border border-brown-900 px-4 py-2">+ {piece ? "بند" : "ستارة"}</button>
      </section>

      <section className="grid gap-4 max-w-2xl">
        <h2 className="font-medium">التكاليف الإضافية والخصم</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">تكلفة التركيب<input value={x.installationCost} onChange={e => setX({ ...x, installationCost: e.target.value })} inputMode="decimal" disabled={x.installationFree} className={input} /></label>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={x.installationFree} onChange={e => setX({ ...x, installationFree: e.target.checked })} /> التركيب مجاني</label>
          <label className="grid gap-1 text-sm">الموصلات والإكسسوارات<input value={x.accessoriesCost} onChange={e => setX({ ...x, accessoriesCost: e.target.value })} inputMode="decimal" className={input} /></label>
          <label className="grid gap-1 text-sm">النقل<input value={x.transportCost} onChange={e => setX({ ...x, transportCost: e.target.value })} inputMode="decimal" className={input} /></label>
          <label className="grid gap-1 text-sm">مصروفات إضافية<input value={x.otherCosts} onChange={e => setX({ ...x, otherCosts: e.target.value })} inputMode="decimal" className={input} /></label>
          <label className="grid gap-1 text-sm">صلاحية العرض لحد<input type="date" value={x.validUntil} onChange={e => setX({ ...x, validUntil: e.target.value })} className={input} /></label>
        </div>
        <div className="grid gap-1 text-sm">خصم عام على الأوردر
          <DiscountInput type={x.orderDiscountType} value={x.orderDiscountValue} onType={t => setX({ ...x, orderDiscountType: t })} onValue={v => setX({ ...x, orderDiscountValue: v })} />
        </div>
      </section>

      <section className="rounded-lg border p-5 max-w-md grid gap-2" style={{ background: "var(--surface)", borderColor: "var(--line)" }} aria-live="polite">
        <h2 className="font-medium">الملخص (معاينة، السيرفر بيعيد الحساب عند الحفظ)</h2>
        {preview ? (
          <dl className="grid grid-cols-2 gap-y-1.5">
            <dt>{piece ? "عدد القطع" : "عدد الستائر"}</dt><dd>{preview.totalCurtains.toLocaleString("ar-EG")}</dd>
            {!piece && <><dt>إجمالي المساحة</dt><dd>{m2(preview.totalAreaM2)}</dd></>}
            <dt>قيمة الأقمشة</dt><dd>{egp(preview.fabricsTotal)}</dd>
            <dt>الإضافات</dt><dd>{egp(preview.extrasTotal)}</dd>
            <dt>الخصومات</dt><dd>{egp(preview.discountsTotal)}</dd>
            {inspectionCredit > 0 && (<><dt>خصم سعر المعاينة</dt><dd>{egp(preview.inspectionCredit)}</dd></>)}
            <dt className="font-semibold">الإجمالي النهائي</dt><dd className="font-semibold text-lg">{egp(preview.grandTotal)}</dd>
          </dl>
        ) : <p className="opacity-70">راجع المقاسات والأسعار.</p>}
      </section>
    </ActionForm>
  );
}
