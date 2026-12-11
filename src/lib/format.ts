export const egp = (n: number) => `${n.toLocaleString("ar-EG", { maximumFractionDigits: 2 })} ج.م`;
export const m2 = (n: number) => `${n.toLocaleString("ar-EG", { maximumFractionDigits: 3 })} م²`;

/** Order / document numbers: Arabic digits, no thousands separator (1234, not 1,234). */
export const idNum = (n: number) => n.toLocaleString("ar-EG", { useGrouping: false });
