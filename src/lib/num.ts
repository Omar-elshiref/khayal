/** Accepts "2,5", "٢٫٥" or "2.5" and returns a number (NaN when invalid). */
export function parseNum(raw: unknown): number {
  const s = String(raw ?? "").trim()
    .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[,٫]/g, ".");
  return s === "" ? NaN : Number(s);
}
