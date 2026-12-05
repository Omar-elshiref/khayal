import { describe, it, expect } from "vitest";
import { normalizePhone, isValidPhone } from "./phone";

describe("normalizePhone", () => {
  it("handles spaces, dashes and country code", () => {
    expect(normalizePhone("010 1234-5678")).toBe("01012345678");
    expect(normalizePhone("+20 101 234 5678")).toBe("01012345678");
    expect(normalizePhone("00201012345678")).toBe("01012345678");
    expect(normalizePhone("201012345678")).toBe("01012345678");
    expect(normalizePhone("1012345678")).toBe("01012345678");
  });
  it("handles Arabic digits", () => {
    expect(normalizePhone("٠١٠١٢٣٤٥٦٧٨")).toBe("01012345678");
  });
  it("validates length", () => {
    expect(isValidPhone("0101")).toBe(false);
    expect(isValidPhone("01012345678")).toBe(true);
  });
});
