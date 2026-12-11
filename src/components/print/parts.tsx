import { egp, m2 } from "@/lib/format";

export function Kv({ items }: { items: [string, React.ReactNode][] }) {
  return <div className="kv">{items.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => <div key={k}><b>{k}</b>{v}</div>)}</div>;
}

export interface PLine {
  room: string; fabricCode: string; curtainType: string; color: string | null;
  widthM: unknown; heightM: unknown; quantity: number; areaM2?: unknown; pricePerM2?: unknown;
  discountType?: string; discountValue?: unknown; lineTotal?: unknown;
}
const DISC: Record<string, string> = { FIXED: "ج.م", PERCENT: "%" };

export function LinesTable({ lines, prices, simple }: { lines: PLine[]; prices: boolean; simple?: boolean }) {
  const cur = !simple;
  return (
    <table>
      <thead><tr>
        <th>#</th><th>{simple ? "البند" : "الغرفة"}</th><th>{simple ? "كود القطعة" : "الكود"}</th><th>{simple ? "الوصف" : "النوع"}</th>
        {cur && <><th>اللون</th><th className="num">العرض</th><th className="num">الارتفاع</th></>}
        <th className="num">الكمية</th>
        {prices && <>{cur && <th className="num">المساحة</th>}<th className="num">{simple ? "سعر الوحدة" : "سعر المتر"}</th><th>الخصم</th><th className="num">الإجمالي</th></>}
      </tr></thead>
      <tbody>
        {lines.map((l, i) => (
          <tr key={i}>
            <td>{(i + 1).toLocaleString("ar-EG")}</td><td>{l.room}</td><td dir="ltr">{l.fabricCode}</td><td>{l.curtainType}</td>
            {cur && <><td>{l.color}</td><td className="num">{Number(l.widthM).toLocaleString("ar-EG")}</td><td className="num">{Number(l.heightM).toLocaleString("ar-EG")}</td></>}
            <td className="num">{l.quantity.toLocaleString("ar-EG")}</td>
            {prices && <>
              {cur && <td className="num">{m2(Number(l.areaM2))}</td>}<td className="num">{egp(Number(l.pricePerM2))}</td>
              <td className="num">{!l.discountType || l.discountType === "NONE" ? "—" : `${Number(l.discountValue).toLocaleString("ar-EG")} ${DISC[l.discountType]}`}</td>
              <td className="num">{egp(Number(l.lineTotal))}</td>
            </>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Terms({ items }: { items: string[] }) {
  return <ul className="terms">{items.map(t => <li key={t}>{t}</li>)}</ul>;
}

export function Signatures({ labels }: { labels: string[] }) {
  return <div className="sign keep">{labels.map(l => <div key={l}>{l}</div>)}</div>;
}
