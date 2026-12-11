// All money math runs on integer piasters (1 EGP = 100) so totals never drift.
export type DiscountType = "NONE" | "FIXED" | "PERCENT";
export interface Discount { type: DiscountType; value: number } // FIXED in EGP, PERCENT 0-100

export interface LineInput {
  widthM: number; heightM: number; quantity: number;
  pricePerM2: number; discount: Discount;
  /** AREA (default): curtains priced per m². PIECE: maintenance / accessories priced per item (pricePerM2 is then the unit price). */
  mode?: "AREA" | "PIECE";
}
export interface QuoteInput {
  lines: LineInput[];
  installationCost: number; installationFree: boolean;
  accessoriesCost: number; transportCost: number; otherCosts: number;
  orderDiscount: Discount;
  inspectionCredit: number; // paid inspection fee, deducted from the total
}

const toP = (egp: number) => Math.round(egp * 100);
const toE = (p: number) => p / 100;

export function applyDiscount(basePiasters: number, d: Discount): number {
  if (d.type === "FIXED") return Math.min(basePiasters, toP(d.value));
  if (d.type === "PERCENT") {
    if (d.value < 0 || d.value > 100) throw new Error("نسبة الخصم لازم تكون بين 0 و100");
    return Math.round((basePiasters * d.value) / 100);
  }
  return 0;
}

export function calcLine(l: LineInput) {
  const piece = l.mode === "PIECE";
  if (l.quantity < 1 || (!piece && (l.widthM <= 0 || l.heightM <= 0))) throw new Error("مقاسات أو كمية غير صحيحة");
  const areaM2 = piece ? 0 : Math.round(l.widthM * l.heightM * l.quantity * 1000) / 1000;
  const gross = piece ? Math.round(l.quantity * toP(l.pricePerM2)) : Math.round(areaM2 * toP(l.pricePerM2));
  const discount = applyDiscount(gross, l.discount);
  return { areaM2, gross: toE(gross), discount: toE(discount), total: toE(gross - discount) };
}

export function calcQuote(q: QuoteInput) {
  const lines = q.lines.map(calcLine);
  const fabricsGross = lines.reduce((s, l) => s + toP(l.gross), 0);
  const lineDiscounts = lines.reduce((s, l) => s + toP(l.discount), 0);
  const fabricsNet = fabricsGross - lineDiscounts;

  const extras =
    (q.installationFree ? 0 : toP(q.installationCost)) +
    toP(q.accessoriesCost) + toP(q.transportCost) + toP(q.otherCosts);

  const orderDiscount = applyDiscount(fabricsNet + extras, q.orderDiscount);
  const credit = Math.min(toP(q.inspectionCredit), fabricsNet + extras - orderDiscount);
  const grand = fabricsNet + extras - orderDiscount - credit;

  return {
    lines,
    totalCurtains: q.lines.reduce((s, l) => s + l.quantity, 0),
    totalAreaM2: Math.round(lines.reduce((s, l) => s + l.areaM2, 0) * 1000) / 1000,
    fabricsTotal: toE(fabricsNet),
    extrasTotal: toE(extras),
    discountsTotal: toE(lineDiscounts + orderDiscount),
    inspectionCredit: toE(credit),
    grandTotal: toE(grand),
  };
}

/** Outstanding balance. Only real payments count; the order value is never treated as collected. */
export function remaining(grandTotal: number, payments: number[]) {
  return toE(toP(grandTotal) - payments.reduce((s, p) => s + toP(p), 0));
}

/** Purchase order totals: unitCost is the cost of ONE curtain piece. */
export function calcPurchase(items: { quantity: number; unitCost: number }[]) {
  const lines = items.map(i => {
    if (i.quantity < 1 || i.unitCost < 0) throw new Error("كمية أو تكلفة غير صحيحة");
    return toE(Math.round(toP(i.unitCost) * i.quantity));
  });
  return { lines, total: toE(lines.reduce((s, l) => s + toP(l), 0)) };
}

export const sumMoney = (values: number[]) => toE(values.reduce((s, v) => s + toP(v), 0));
export const subMoney = (a: number, b: number) => toE(toP(a) - toP(b));
