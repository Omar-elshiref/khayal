/** Fabric codes whose required quantity (from the quotation) is not fully covered by the purchase orders. */
export function missingCodes(
  lines: { fabricCode: string; quantity: number }[],
  pos: { items: { fabricCode: string; quantity: number }[] }[],
): string[] {
  const need = new Map<string, number>();
  for (const l of lines) need.set(l.fabricCode.toLowerCase(), (need.get(l.fabricCode.toLowerCase()) ?? 0) + l.quantity);
  const have = new Map<string, number>();
  for (const p of pos) for (const i of p.items) have.set(i.fabricCode.toLowerCase(), (have.get(i.fabricCode.toLowerCase()) ?? 0) + i.quantity);
  return [...need].filter(([code, q]) => (have.get(code) ?? 0) < q).map(([code]) => code);
}
