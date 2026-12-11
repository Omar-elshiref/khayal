import { describe, it, expect } from "vitest";
import { calcLine, calcQuote, remaining } from "./index";

const none = { type: "NONE", value: 0 } as const;

describe("pricing", () => {
  it("area = width × height × quantity", () => {
    const r = calcLine({ widthM: 2.5, heightM: 2.7, quantity: 2, pricePerM2: 400, discount: none });
    expect(r.areaM2).toBe(13.5);
    expect(r.total).toBe(5400);
  });
  it("percent and fixed line discounts", () => {
    expect(calcLine({ widthM: 2, heightM: 2, quantity: 1, pricePerM2: 100, discount: { type: "PERCENT", value: 10 } }).total).toBe(360);
    expect(calcLine({ widthM: 2, heightM: 2, quantity: 1, pricePerM2: 100, discount: { type: "FIXED", value: 50 } }).total).toBe(350);
  });
  it("full quote with free installation, order discount and inspection credit", () => {
    const q = calcQuote({
      lines: [{ widthM: 3, heightM: 2.8, quantity: 1, pricePerM2: 500, discount: none }], // 4200
      installationCost: 600, installationFree: true,
      accessoriesCost: 300, transportCost: 100, otherCosts: 0,
      orderDiscount: { type: "PERCENT", value: 10 },   // 10% of 4600 = 460
      inspectionCredit: 150,
    });
    expect(q.extrasTotal).toBe(400);
    expect(q.discountsTotal).toBe(460);
    expect(q.grandTotal).toBe(4600 - 460 - 150);
  });
  it("remaining only subtracts real payments", () => {
    expect(remaining(3990, [1000, 500])).toBe(2490);
  });
});

import { calcPurchase } from "./index";
describe("purchase totals", () => {
  it("sums unit cost × quantity without drift", () => {
    const r = calcPurchase([{ quantity: 3, unitCost: 10.1 }, { quantity: 1, unitCost: 0.2 }]);
    expect(r.lines).toEqual([30.3, 0.2]);
    expect(r.total).toBe(30.5);
  });
});

import { sumMoney, subMoney } from "./index";
describe("money helpers", () => {
  it("sums and subtracts without float drift", () => {
    expect(sumMoney([0.1, 0.2])).toBe(0.3);
    expect(subMoney(1000.1, 400.05)).toBe(600.05);
  });
});

describe("piece-priced lines (maintenance / accessories)", () => {
  it("quantity × unit price with discount, no area", () => {
    const r = calcLine({ widthM: 0, heightM: 0, quantity: 3, pricePerM2: 50, discount: { type: "PERCENT", value: 10 }, mode: "PIECE" });
    expect(r.areaM2).toBe(0);
    expect(r.gross).toBe(150);
    expect(r.total).toBe(135);
  });
});
