import { describe, it, expect } from "vitest";
import { randomOrderNumber } from "./order-number";

describe("randomOrderNumber", () => {
  it("is always four digits", () => {
    expect(randomOrderNumber(() => 0)).toBe(1000);
    expect(randomOrderNumber(() => 0.999999)).toBe(9999);
    for (let i = 0; i < 500; i++) { const n = randomOrderNumber(); expect(n).toBeGreaterThanOrEqual(1000); expect(n).toBeLessThanOrEqual(9999); }
  });
});
