import { describe, it, expect } from "vitest";
import { cairoLocalToDate, toCairoLocalInput } from "./time";
import { parseNum } from "./num";

describe("Cairo time", () => {
  it("winter is UTC+2", () => expect(cairoLocalToDate("2026-12-05T10:00").toISOString()).toBe("2026-12-05T08:00:00.000Z"));
  it("summer is UTC+3", () => expect(cairoLocalToDate("2026-07-05T10:00").toISOString()).toBe("2026-07-05T07:00:00.000Z"));
  it("round-trips", () => expect(toCairoLocalInput(cairoLocalToDate("2026-12-05T10:30"))).toBe("2026-12-05T10:30"));
});
describe("parseNum", () => {
  it("handles comma and Arabic digits", () => {
    expect(parseNum("2,5")).toBe(2.5);
    expect(parseNum("٢٫٧")).toBe(2.7);
    expect(parseNum("")).toBeNaN();
  });
});
