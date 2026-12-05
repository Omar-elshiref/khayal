const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Normalises Egyptian phone input so the same number is never saved twice in different shapes. */
export function normalizePhone(raw: string): string {
  let s = raw.replace(/[٠-٩]/g, d => String(ARABIC_DIGITS.indexOf(d))).replace(/[^\d+]/g, "");
  if (s.startsWith("+20")) s = "0" + s.slice(3);
  else if (s.startsWith("0020")) s = "0" + s.slice(4);
  else if (s.startsWith("20") && s.length === 12) s = "0" + s.slice(2);
  else if (/^1\d{9}$/.test(s)) s = "0" + s; // 1012345678 -> 01012345678
  return s.replace(/\D/g, "");
}

export const isValidPhone = (p: string) => p.length >= 8 && p.length <= 15;
