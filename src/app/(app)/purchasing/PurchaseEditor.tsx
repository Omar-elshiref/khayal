"use client";
import { useMemo, useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { savePurchaseAction } from "./actions";
import { calcPurchase } from "@/lib/pricing";
import { parseNum } from "@/lib/num";
import { egp } from "@/lib/format";

const input = "w-full rounded-md border px-2.5 py-2 bg-white text-brown-900";
const n = (s: string) => { const v = parseNum(s); return Number.isFinite(v) ? v : 0; };

export interface PoItemForm { fabricCode: string; curtainType: string; widthM: string; heightM: string; quantity: string; unitCost: string }
export interface PoInitial { supplierId: string; expectedDelivery: string; notes: string; items: PoItemForm[] }

export function PurchaseEditor({ poId, orderId, suppliers, initial }: {
  poId: string; orderId: string; suppliers: { id: string; name: string }[]; initial: PoInitial;
}) {
  const [x, setX] = useState({ supplierId: initial.supplierId, expectedDelivery: initial.expectedDelivery, notes: initial.notes });
  const [items, setItems] = useState<PoItemForm[]>(initial.items);
  const set = (i: number, patch: Partial<PoItemForm>) => setItems(a => a.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  const total = useMemo(() => {
    try { return calcPurchase(items.filter(i => n(i.quantity) >= 1).map(i => ({ quantity: n(i.quantity), unitCost: n(i.unitCost) }))).total; } catch { return null; }
  }, [items]);

  return (
    <ActionForm action={savePurchaseAction.bind(null, poId)} submit="حفظ طلب الشراء" className="grid gap-8">
      <input type="hidden" name="payload" value={JSON.stringify({ orderId, ...x, items })} />
      <section className="grid gap-4 max-w-xl">
        <label className="grid gap-1">المورد
          <select value={x.supplierId} onChange={e => setX({ ...x, supplierId: e.target.value })} className={input}>
            <option value="" disabled>اختار المورد</option>
            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1">تاريخ التسليم المتوقع<input type="date" value={x.expectedDelivery} onChange={e => setX({ ...x, expectedDelivery: e.target.value })} className={input} /></label>
        <label className="grid gap-1">ملاحظات المشتريات<textarea rows={2} value={x.notes} onChange={e => setX({ ...x, notes: e.target.value })} className={input} /></label>
      </section>

      <section className="grid gap-4">
        <h2 className="font-medium">الأصناف ({items.length})</h2>
        <p className="text-sm opacity-70">التكلفة هنا للستارة الواحدة. لو بتقسم الأوردر على أكتر من مورد، امسح الأصناف اللي مش عند المورد ده أو قلل الكمية.</p>
        {items.map((it, i) => (
          <div key={i} className="rounded-lg border p-4 grid gap-3" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <label className="grid gap-1 text-sm">كود القماش<input value={it.fabricCode} onChange={e => set(i, { fabricCode: e.target.value })} dir="ltr" className={`${input} text-left`} /></label>
              <label className="grid gap-1 text-sm">نوع الستارة<input value={it.curtainType} onChange={e => set(i, { curtainType: e.target.value })} className={input} /></label>
              <label className="grid gap-1 text-sm">العرض (م)<input value={it.widthM} onChange={e => set(i, { widthM: e.target.value })} inputMode="decimal" className={input} /></label>
              <label className="grid gap-1 text-sm">الارتفاع (م)<input value={it.heightM} onChange={e => set(i, { heightM: e.target.value })} inputMode="decimal" className={input} /></label>
              <label className="grid gap-1 text-sm">الكمية<input value={it.quantity} onChange={e => set(i, { quantity: e.target.value })} inputMode="numeric" className={input} /></label>
              <label className="grid gap-1 text-sm">تكلفة الستارة<input value={it.unitCost} onChange={e => set(i, { unitCost: e.target.value })} inputMode="decimal" className={input} /></label>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="opacity-80">إجمالي الصنف: <strong>{egp(Math.round(n(it.unitCost) * n(it.quantity) * 100) / 100)}</strong></span>
              {items.length > 1 && <button type="button" onClick={() => setItems(a => a.filter((_, k) => k !== i))} className="text-danger">مسح</button>}
            </div>
          </div>
        ))}
        <button type="button" onClick={() => setItems(a => [...a, { fabricCode: "", curtainType: "", widthM: "", heightM: "", quantity: "1", unitCost: "" }])} className="justify-self-start rounded-md border border-brown-900 px-4 py-2">+ صنف</button>
      </section>

      <p className="text-lg" aria-live="polite">إجمالي تكلفة الشراء: <strong>{total != null ? egp(total) : "—"}</strong></p>
    </ActionForm>
  );
}
