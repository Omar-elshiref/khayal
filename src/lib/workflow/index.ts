import { can, type Permission, type UserLike } from "../rbac";

export interface Transition<S extends string> {
  to: S;
  permission: Permission;
  reasonRequired?: boolean;
  guard?: (ctx: Record<string, any>) => string | null; // return an Arabic error message to block
}
export type Machine<S extends string> = Partial<Record<S, Transition<S>[]>>;

// ───────── Quotation ─────────
type Q = "DRAFT" | "PENDING_ACCOUNTING" | "ACCOUNTING_APPROVED" | "ACCOUNTING_REJECTED" | "ACCOUNTING_CHANGES_REQUESTED"
  | "SENT_TO_CUSTOMER" | "CUSTOMER_APPROVED" | "CUSTOMER_CHANGES_REQUESTED" | "CUSTOMER_REJECTED" | "NO_RESPONSE" | "SUPERSEDED" | "CONVERTED";

export const quotationMachine: Machine<Q> = {
  DRAFT: [{ to: "PENDING_ACCOUNTING", permission: "quotation:create", guard: c => (c.lineCount > 0 ? null : "أضف ستارة واحدة على الأقل") }],
  PENDING_ACCOUNTING: [
    { to: "ACCOUNTING_APPROVED", permission: "quotation:review" },
    { to: "ACCOUNTING_REJECTED", permission: "quotation:review", reasonRequired: true },
    { to: "ACCOUNTING_CHANGES_REQUESTED", permission: "quotation:review", reasonRequired: true },
  ],
  ACCOUNTING_CHANGES_REQUESTED: [{ to: "SUPERSEDED", permission: "quotation:create" }], // a new version replaces it
  ACCOUNTING_APPROVED: [{ to: "SENT_TO_CUSTOMER", permission: "quotation:customer-decision" }],
  SENT_TO_CUSTOMER: [
    { to: "CUSTOMER_APPROVED", permission: "quotation:customer-decision", guard: c => (c.decisionVia ? null : "سجّل طريقة تأكيد العميل") },
    { to: "CUSTOMER_CHANGES_REQUESTED", permission: "quotation:customer-decision", reasonRequired: true },
    { to: "CUSTOMER_REJECTED", permission: "quotation:customer-decision", reasonRequired: true },
    { to: "NO_RESPONSE", permission: "quotation:customer-decision" },
  ],
  NO_RESPONSE: [
    { to: "CUSTOMER_APPROVED", permission: "quotation:customer-decision" },
    { to: "CUSTOMER_REJECTED", permission: "quotation:customer-decision", reasonRequired: true },
  ],
  CUSTOMER_CHANGES_REQUESTED: [{ to: "SUPERSEDED", permission: "quotation:create" }],
  // Rule 1: conversion only from a quotation Accounting approved AND the customer accepted.
  CUSTOMER_APPROVED: [{ to: "CONVERTED", permission: "order:convert", guard: c => (c.accountingApproved ? null : "العرض ما اتعتمدش من الحسابات") }],
};

// ───────── Order ─────────
type O = "NEW" | "AWAITING_PURCHASE_APPROVAL" | "PURCHASE_APPROVED" | "ORDERED_FROM_SUPPLIER" | "IN_PRODUCTION"
  | "READY_TO_RECEIVE" | "RECEIVED" | "READY_FOR_INSTALL" | "INSTALL_SCHEDULED" | "INSTALLING" | "INSTALLED"
  | "PENDING_COLLECTION" | "COMPLETED" | "POSTPONED" | "CANCELLED";

export const orderMachine: Machine<O> = {
  NEW: [{ to: "AWAITING_PURCHASE_APPROVAL", permission: "purchase:create" }],
  AWAITING_PURCHASE_APPROVAL: [
    { to: "PURCHASE_APPROVED", permission: "purchase:review" },
    { to: "NEW", permission: "purchase:review", reasonRequired: true }, // rejected / changes requested
  ],
  PURCHASE_APPROVED: [{ to: "ORDERED_FROM_SUPPLIER", permission: "purchase:update-status" }],
  ORDERED_FROM_SUPPLIER: [{ to: "IN_PRODUCTION", permission: "purchase:update-status" }, { to: "READY_TO_RECEIVE", permission: "purchase:update-status" }],
  IN_PRODUCTION: [{ to: "READY_TO_RECEIVE", permission: "purchase:update-status" }],
  READY_TO_RECEIVE: [{ to: "RECEIVED", permission: "purchase:update-status" }],
  // Rule 3: ready for install only after approval + purchase + receipt of ALL items.
  RECEIVED: [{ to: "READY_FOR_INSTALL", permission: "purchase:update-status", guard: c => (c.allItemsReceived ? null : "لسه في أصناف ما اتستلمتش") }],
  READY_FOR_INSTALL: [{ to: "INSTALL_SCHEDULED", permission: "installation:schedule" }],
  INSTALL_SCHEDULED: [{ to: "INSTALLING", permission: "installation:execute" }, { to: "POSTPONED", permission: "installation:schedule", reasonRequired: true }],
  POSTPONED: [{ to: "INSTALL_SCHEDULED", permission: "installation:schedule" }],
  INSTALLING: [
    { to: "INSTALLED", permission: "installation:execute" },               // full installation only
    { to: "POSTPONED", permission: "installation:execute", reasonRequired: true },
  ],
  INSTALLED: [{ to: "PENDING_COLLECTION", permission: "payment:record" }],
  // Rule 4: close only when installed and fully collected (or an Admin-approved exception).
  PENDING_COLLECTION: [{ to: "COMPLETED", permission: "order:close", guard: c => (c.remaining <= 0 || c.adminException ? null : "في مبلغ متبقي، لازم تحصيل أو استثناء من الإدارة") }],
};

export class WorkflowError extends Error {}

export function assertTransition<S extends string>(
  machine: Machine<S>, from: S, to: S, user: UserLike,
  ctx: Record<string, any> = {}, reason?: string,
): Transition<S> {
  const matches = (machine[from] ?? []).filter(x => x.to === to);
  if (matches.length === 0) {
    // Rule 10: Admin may bypass stages, but a reason is mandatory and it is logged by the caller.
    if (user.role === "ADMIN" && can(user, "order:override-stage")) {
      if (!reason?.trim()) throw new WorkflowError("سبب تجاوز المرحلة مطلوب");
      return { to, permission: "order:override-stage", reasonRequired: true };
    }
    throw new WorkflowError(`مفيش انتقال من ${from} إلى ${to}`);
  }
  // The first alternative the user is allowed to use wins.
  const t = matches.find(x => can(user, x.permission)) ?? matches[0];
  if (!can(user, t.permission)) throw new WorkflowError("FORBIDDEN");
  if (t.reasonRequired && !reason?.trim()) throw new WorkflowError("السبب مطلوب"); // Rule 6
  const blocked = t.guard?.(ctx);
  if (blocked) throw new WorkflowError(blocked);
  return t;
}

/** Warranty runs 3 months from the installation date. */
export function warrantyPeriod(installedAt: Date, months = 3) {
  const end = new Date(installedAt);
  end.setMonth(end.getMonth() + months);
  return { startDate: installedAt, endDate: end, months };
}

// ───────── Measurement request (curtains) / inspection (maintenance) ─────────
// Sales deals with the customer, Purchasing arranges the technician (Khayal's own or the supplier's) and confirms the appointment.
// Scheduling and technician assignment are explicit operations (they derive NEW / SCHEDULED / ASSIGNED).
type I = "NEW" | "SCHEDULED" | "ASSIGNED" | "CONFIRMED" | "DONE" | "NOT_DONE" | "POSTPONED" | "CANCELLED";

const iPostpone: Transition<I>[] = [
  { to: "POSTPONED", permission: "inspection:create", reasonRequired: true },
  { to: "POSTPONED", permission: "inspection:assign", reasonRequired: true },
];
const iCancel: Transition<I>[] = [
  { to: "CANCELLED", permission: "inspection:create", reasonRequired: true },
  { to: "CANCELLED", permission: "inspection:assign", reasonRequired: true },
];

export const inspectionMachine: Machine<I> = {
  NEW: [...iCancel],
  SCHEDULED: [...iPostpone, ...iCancel],
  ASSIGNED: [{ to: "CONFIRMED", permission: "inspection:assign" }, ...iPostpone, ...iCancel],
  CONFIRMED: [
    { to: "DONE", permission: "inspection:assign" },
    { to: "DONE", permission: "inspection:execute" },
    { to: "NOT_DONE", permission: "inspection:assign", reasonRequired: true },
    { to: "NOT_DONE", permission: "inspection:execute", reasonRequired: true },
    ...iPostpone, ...iCancel,
  ],
  POSTPONED: [...iCancel],
  NOT_DONE: [...iCancel],
};

// ───────── Purchase order ─────────
type P = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "AWAITING_PURCHASE"
  | "PURCHASED" | "IN_PRODUCTION" | "READY" | "RECEIVED" | "POSTPONED" | "CANCELLED";

const cancel = { to: "CANCELLED" as const, permission: "purchase:create" as Permission, reasonRequired: true };
const postpone = { to: "POSTPONED" as const, permission: "purchase:update-status" as Permission, reasonRequired: true };
const submit: Transition<P> = {
  to: "PENDING_APPROVAL", permission: "purchase:create",
  guard: c => (c.itemCount > 0 ? ((c.zeroCostItems ?? 0) === 0 ? null : "اكتب تكلفة لكل صنف قبل الإرسال للحسابات") : "أضف صنف واحد على الأقل"),
};

export const purchaseMachine: Machine<P> = {
  DRAFT: [submit, cancel],
  CHANGES_REQUESTED: [submit, cancel],
  REJECTED: [submit, cancel],
  PENDING_APPROVAL: [
    { to: "APPROVED", permission: "purchase:review" },
    { to: "REJECTED", permission: "purchase:review", reasonRequired: true },
    { to: "CHANGES_REQUESTED", permission: "purchase:review", reasonRequired: true },
    cancel,
  ],
  // Rule 2: nothing is "purchased" before Accounting approves.
  APPROVED: [{ to: "PURCHASED", permission: "purchase:update-status", guard: c => (c.hasSupplierOrder ? null : "اختار المورد واكتب رقم أوردر المورد") }, postpone, cancel],
  PURCHASED: [
    { to: "IN_PRODUCTION", permission: "purchase:update-status" },
    { to: "READY", permission: "purchase:update-status" }, postpone, cancel,
  ],
  IN_PRODUCTION: [{ to: "READY", permission: "purchase:update-status" }, postpone, cancel],
  READY: [{ to: "RECEIVED", permission: "purchase:update-status" }, postpone, cancel],
  POSTPONED: [{ to: "APPROVED", permission: "purchase:update-status" }, cancel],
};

// ───────── Installation (no partial status: either fully done, or postponed / failed with a reason and a new date) ─────────
// Sales creates the request and agrees the date with the customer; Purchasing assigns the technician (Khayal's or the supplier's) and confirms.
type N = "NOT_SCHEDULED" | "SCHEDULED" | "ASSIGNED" | "WAITING" | "IN_PROGRESS" | "DONE" | "POSTPONED" | "FAILED";

const nPostpone: Transition<N>[] = [
  { to: "POSTPONED", permission: "installation:schedule", reasonRequired: true },
  { to: "POSTPONED", permission: "installation:assign", reasonRequired: true },
];
const both = (to: N, reasonRequired = false): Transition<N>[] => [
  { to, permission: "installation:execute", reasonRequired },
  { to, permission: "installation:assign", reasonRequired },
];

export const installationMachine: Machine<N> = {
  SCHEDULED: [...nPostpone],
  ASSIGNED: [{ to: "WAITING", permission: "installation:assign" }, ...nPostpone],
  WAITING: [...both("IN_PROGRESS"), ...nPostpone, ...both("FAILED", true)],
  IN_PROGRESS: [...both("DONE"), ...both("FAILED", true), ...both("POSTPONED", true)],
};
