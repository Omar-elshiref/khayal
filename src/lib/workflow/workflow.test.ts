import { describe, it, expect } from "vitest";
import { assertTransition, orderMachine, quotationMachine, warrantyPeriod } from "./index";

const sales = { role: "SALES" } as const;
const acc = { role: "ACCOUNTING" } as const;
const admin = { role: "ADMIN" } as const;

describe("workflow rules", () => {
  it("sales cannot convert a quotation accounting has not approved", () => {
    expect(() => assertTransition(quotationMachine, "PENDING_ACCOUNTING", "CONVERTED", sales)).toThrow();
  });
  it("accounting rejection needs a reason", () => {
    expect(() => assertTransition(quotationMachine, "PENDING_ACCOUNTING", "ACCOUNTING_REJECTED", acc)).toThrow();
    expect(() => assertTransition(quotationMachine, "PENDING_ACCOUNTING", "ACCOUNTING_REJECTED", acc, {}, "السعر غلط")).not.toThrow();
  });
  it("order is not ready for install until everything is received", () => {
    const p = { role: "PURCHASING" } as const;
    expect(() => assertTransition(orderMachine, "RECEIVED", "READY_FOR_INSTALL", p, { allItemsReceived: false })).toThrow();
    expect(() => assertTransition(orderMachine, "RECEIVED", "READY_FOR_INSTALL", p, { allItemsReceived: true })).not.toThrow();
  });
  it("cannot close with a balance unless admin exception", () => {
    expect(() => assertTransition(orderMachine, "PENDING_COLLECTION", "COMPLETED", acc, { remaining: 500 })).toThrow();
    expect(() => assertTransition(orderMachine, "PENDING_COLLECTION", "COMPLETED", acc, { remaining: 0 })).not.toThrow();
  });
  it("only admin can skip stages, and only with a reason", () => {
    expect(() => assertTransition(orderMachine, "NEW", "COMPLETED", sales)).toThrow();
    expect(() => assertTransition(orderMachine, "NEW", "COMPLETED", admin)).toThrow();
    expect(() => assertTransition(orderMachine, "NEW", "COMPLETED", admin, {}, "حالة خاصة")).not.toThrow();
  });
  it("warranty is 3 months from installation", () => {
    const w = warrantyPeriod(new Date("2026-12-15"));
    expect(w.endDate.toISOString().slice(0, 10)).toBe("2027-03-15");
  });
});

import { inspectionMachine } from "./index";
describe("inspection workflow", () => {
  const tech = { role: "TECHNICIAN" } as const;
  it("technician cannot finish without measurements", () => {
    expect(() => assertTransition(inspectionMachine, "CONFIRMED", "DONE", tech, { measurementCount: 0 })).toThrow();
    expect(() => assertTransition(inspectionMachine, "CONFIRMED", "DONE", tech, { measurementCount: 3 })).not.toThrow();
  });
  it("technician cannot cancel; sales needs a reason", () => {
    expect(() => assertTransition(inspectionMachine, "CONFIRMED", "CANCELLED", tech, {}, "x")).toThrow();
    expect(() => assertTransition(inspectionMachine, "CONFIRMED", "CANCELLED", sales)).toThrow();
    expect(() => assertTransition(inspectionMachine, "CONFIRMED", "CANCELLED", sales, {}, "العميل لغى")).not.toThrow();
  });
  it("cannot confirm before assigning (only ASSIGNED can be confirmed)", () => {
    expect(() => assertTransition(inspectionMachine, "SCHEDULED", "CONFIRMED", sales)).toThrow();
  });
});

describe("quotation workflow (customer side)", () => {
  it("customer approval needs a confirmation method", () => {
    expect(() => assertTransition(quotationMachine, "SENT_TO_CUSTOMER", "CUSTOMER_APPROVED", sales, {})).toThrow();
    expect(() => assertTransition(quotationMachine, "SENT_TO_CUSTOMER", "CUSTOMER_APPROVED", sales, { decisionVia: "واتساب" })).not.toThrow();
  });
  it("conversion needs accounting approval on record", () => {
    expect(() => assertTransition(quotationMachine, "CUSTOMER_APPROVED", "CONVERTED", sales, { accountingApproved: false })).toThrow();
    expect(() => assertTransition(quotationMachine, "CUSTOMER_APPROVED", "CONVERTED", sales, { accountingApproved: true })).not.toThrow();
  });
  it("accounting cannot send to customer; sales cannot approve for accounting", () => {
    expect(() => assertTransition(quotationMachine, "ACCOUNTING_APPROVED", "SENT_TO_CUSTOMER", acc)).toThrow();
    expect(() => assertTransition(quotationMachine, "PENDING_ACCOUNTING", "ACCOUNTING_APPROVED", sales)).toThrow();
  });
});

import { purchaseMachine } from "./index";
describe("purchase workflow", () => {
  const buyer = { role: "PURCHASING" } as const;
  it("cannot be purchased before accounting approval", () => {
    expect(() => assertTransition(purchaseMachine, "PENDING_APPROVAL", "PURCHASED", buyer)).toThrow();
    expect(() => assertTransition(purchaseMachine, "DRAFT", "PURCHASED", buyer)).toThrow();
    expect(() => assertTransition(purchaseMachine, "APPROVED", "PURCHASED", buyer)).not.toThrow();
  });
  it("purchasing cannot approve its own PO; accounting cannot mark purchased", () => {
    expect(() => assertTransition(purchaseMachine, "PENDING_APPROVAL", "APPROVED", buyer)).toThrow();
    expect(() => assertTransition(purchaseMachine, "APPROVED", "PURCHASED", acc)).toThrow();
  });
  it("rejection needs a reason; submit needs items", () => {
    expect(() => assertTransition(purchaseMachine, "PENDING_APPROVAL", "REJECTED", acc)).toThrow();
    expect(() => assertTransition(purchaseMachine, "DRAFT", "PENDING_APPROVAL", buyer, { itemCount: 0 })).toThrow();
    expect(() => assertTransition(purchaseMachine, "DRAFT", "PENDING_APPROVAL", buyer, { itemCount: 2 })).not.toThrow();
  });
});

import { installationMachine } from "./index";
describe("installation workflow", () => {
  const tech2 = { role: "TECHNICIAN" } as const;
  it("technician can only start after the appointment is confirmed", () => {
    expect(() => assertTransition(installationMachine, "ASSIGNED", "IN_PROGRESS", tech2)).toThrow();
    expect(() => assertTransition(installationMachine, "WAITING", "IN_PROGRESS", tech2)).not.toThrow();
  });
  it("there is no partial installation status; failure needs a reason", () => {
    expect(() => assertTransition(installationMachine, "IN_PROGRESS", "PARTIAL" as any, tech2)).toThrow();
    expect(() => assertTransition(installationMachine, "IN_PROGRESS", "FAILED", tech2)).toThrow();
    expect(() => assertTransition(installationMachine, "IN_PROGRESS", "FAILED", tech2, {}, "العميل مش موجود")).not.toThrow();
  });
  it("technician cannot confirm or postpone on behalf of sales", () => {
    expect(() => assertTransition(installationMachine, "ASSIGNED", "WAITING", tech2)).toThrow();
    expect(() => assertTransition(installationMachine, "WAITING", "POSTPONED", tech2, {}, "x")).toThrow();
  });
});
describe("closing an order", () => {
  it("balance blocks closing unless an admin exception is recorded", () => {
    expect(() => assertTransition(orderMachine, "PENDING_COLLECTION", "COMPLETED", acc, { remaining: 100, adminException: false })).toThrow();
    expect(() => assertTransition(orderMachine, "PENDING_COLLECTION", "COMPLETED", acc, { remaining: 100, adminException: true })).not.toThrow();
  });
});
