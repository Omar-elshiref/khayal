export type DiscountKind = "NONE" | "FIXED" | "PERCENT";
export interface EditorLine {
  room: string; fabricCode: string; curtainType: string; color: string;
  widthM: string; heightM: string; quantity: string; pricePerM2: string;
  discountType: DiscountKind; discountValue: string;
}
export interface EditorInitial {
  lines: EditorLine[]; validUntil: string;
  installationCost: string; installationFree: boolean; accessoriesCost: string; transportCost: string; otherCosts: string;
  orderDiscountType: DiscountKind; orderDiscountValue: string;
}
export const emptyLine = (room = "", widthM = "", heightM = ""): EditorLine => ({
  room, fabricCode: "", curtainType: "", color: "", widthM, heightM, quantity: "1", pricePerM2: "", discountType: "NONE", discountValue: "",
});
export const emptyInitial = (validUntil: string, lines: EditorLine[]): EditorInitial => ({
  lines, validUntil, installationCost: "", installationFree: false, accessoriesCost: "", transportCost: "", otherCosts: "",
  orderDiscountType: "NONE", orderDiscountValue: "",
});
