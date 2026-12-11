import { describe, it, expect } from "vitest";
import { missingCodes } from "./coverage";

describe("purchase coverage", () => {
  const lines = [{ fabricCode: "A1", quantity: 2 }, { fabricCode: "a1", quantity: 1 }, { fabricCode: "B2", quantity: 1 }];
  it("reports codes that are short", () => {
    expect(missingCodes(lines, [{ items: [{ fabricCode: "A1", quantity: 3 }] }])).toEqual(["b2"]);
  });
  it("adds quantities across several purchase orders, ignoring case", () => {
    expect(missingCodes(lines, [{ items: [{ fabricCode: "a1", quantity: 2 }] }, { items: [{ fabricCode: "A1", quantity: 1 }, { fabricCode: "b2", quantity: 1 }] }])).toEqual([]);
  });
});
