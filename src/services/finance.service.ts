import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can, requirePermission } from "@/lib/rbac";
import { assertTransition, orderMachine, warrantyPeriod, WorkflowError } from "@/lib/workflow";
import { remaining as calcRemaining, sumMoney, subMoney } from "@/lib/pricing";
import { notify } from "./notification.service";

/** Everything the money side of one order needs, in one place. Collected money = real payments only. */
export async function orderFinancials(orderId: string) {
  const o = await db.order.findUnique({
    where: { id: orderId },
    include: {
      payments: { orderBy: { paidAt: "asc" } },
      expenses: { orderBy: { createdAt: "asc" } },
      purchaseOrders: { where: { status: { notIn: ["CANCELLED", "DRAFT", "REJECTED", "CHANGES_REQUESTED"] } }, select: { totalCost: true } },
      quotation: { select: { lines: { select: { costPerM2: true, areaM2: true } } } },
    },
  });
  if (!o) return null;
  const total = Number(o.totalPrice);
  const paid = sumMoney(o.payments.map(p => Number(p.amount)));
  const remaining = calcRemaining(total, o.payments.map(p => Number(p.amount)));
  const fabricCostEstimate = sumMoney(o.quotation.lines.map(l => Math.round(Number(l.costPerM2) * Number(l.areaM2) * 100) / 100));
  const purchaseCost = sumMoney(o.purchaseOrders.map(p => Number(p.totalCost)));
  const expensesTotal = sumMoney(o.expenses.map(e => Number(e.amount)));
  const actualCost = sumMoney([purchaseCost, expensesTotal]);
  const actualProfit = subMoney(total, actualCost);
  return {
    payments: o.payments.map(p => ({ id: p.id, kind: p.kind, amount: Number(p.amount), method: p.method, receiptNo: p.receiptNo, byUserId: p.byUserId, paidAt: p.paidAt, confirmedAt: p.confirmedAt })),
    expenses: o.expenses.map(e => ({ id: e.id, kind: e.kind, amount: Number(e.amount), note: e.note, createdAt: e.createdAt })),
    total, paid, remaining, fabricCostEstimate, purchaseCost, expensesTotal, actualCost,
    expectedProfit: subMoney(total, fabricCostEstimate), actualProfit,
    marginPct: total > 0 ? Math.round((actualProfit / total) * 1000) / 10 : 0,
  };
}

export async function recordPayment(actor: Actor, orderId: string, d: { kind: "DEPOSIT" | "INSTALLMENT" | "FINAL"; amount: number; method: string }) {
  requirePermission(actor, "payment:record");
  if (!(d.amount > 0)) throw new WorkflowError("اكتب مبلغ أكبر من صفر");
  const o = await db.order.findUnique({ where: { id: orderId }, select: { id: true, number: true, status: true, salesRepId: true } });
  if (!o) throw new WorkflowError("الأوردر مش موجود");
  if (o.status === "CANCELLED") throw new WorkflowError("الأوردر ملغي");
  const f = await orderFinancials(orderId);
  if (!f) throw new WorkflowError("الأوردر مش موجود");
  if (d.amount > f.remaining) throw new WorkflowError(`المبلغ أكبر من المتبقي (${f.remaining}). راجع الرقم.`);
  // Purchasing collects; Accounting confirms. Accounting's own entries are confirmed on the spot.
  const selfConfirm = can(actor, "payment:confirm");
  const p = await db.payment.create({ data: { orderId, kind: d.kind, amount: d.amount, method: d.method, byUserId: actor.id, ...(selfConfirm ? { confirmedAt: new Date(), confirmedById: actor.id } : {}) } });
  await db.activity.create({ data: { entity: "payment", entityId: p.id, orderId, userId: actor.id, action: "create", note: `${d.amount} ج.م — ${d.method} — إيصال ${p.receiptNo}` } });
  const accounting = (await db.user.findMany({ where: { role: "ACCOUNTING", active: true }, select: { id: true } })).map(u => u.id);
  for (const uid of new Set([o.salesRepId, ...accounting])) {
    if (uid !== actor.id) await notify(uid, `اتسجّلت دفعة ${d.amount} ج.م على أوردر ${o.number}${selfConfirm ? "" : " — محتاجة تأكيد الحسابات"}`, `/orders/${orderId}`);
  }
  return p;
}

export async function recordExpense(actor: Actor, orderId: string, d: { kind: "INSTALLATION" | "TRANSPORT" | "OTHER"; amount: number; note?: string }) {
  requirePermission(actor, "expense:record");
  if (!(d.amount > 0)) throw new WorkflowError("اكتب مبلغ أكبر من صفر");
  if (!(await db.order.findUnique({ where: { id: orderId }, select: { id: true } }))) throw new WorkflowError("الأوردر مش موجود");
  const e = await db.expense.create({ data: { orderId, kind: d.kind, amount: d.amount, note: d.note?.trim() || null } });
  await db.activity.create({ data: { entity: "expense", entityId: e.id, orderId, userId: actor.id, action: "create", note: `${d.kind} ${d.amount} ج.م${d.note ? ` — ${d.note}` : ""}` } });
}

export async function confirmPayment(actor: Actor, paymentId: string) {
  requirePermission(actor, "payment:confirm");
  const p = await db.payment.findUnique({ where: { id: paymentId } });
  if (!p) throw new WorkflowError("الدفعة مش موجودة");
  if (p.confirmedAt) return;
  await db.payment.update({ where: { id: paymentId }, data: { confirmedAt: new Date(), confirmedById: actor.id } });
  await db.activity.create({ data: { entity: "payment", entityId: paymentId, orderId: p.orderId, userId: actor.id, action: "confirm", note: `تأكيد استلام ${Number(p.amount)} ج.م — إيصال ${p.receiptNo}` } });
}

/** Rule 4: closing needs a completed installation and a settled balance — or an Admin exception with a reason. Starts the 3-month warranty. */
export async function closeOrder(actor: Actor, orderId: string, exceptionReason?: string) {
  requirePermission(actor, "order:close");
  const o = await db.order.findUnique({ where: { id: orderId }, include: { installations: { where: { status: "DONE" }, orderBy: { finishedAt: "desc" }, take: 1 } } });
  if (!o) throw new WorkflowError("الأوردر مش موجود");
  const f = await orderFinancials(orderId);
  if (!f) throw new WorkflowError("الأوردر مش موجود");
  const unconfirmed = await db.payment.count({ where: { orderId, confirmedAt: null } });
  if (unconfirmed > 0) throw new WorkflowError(`فيه ${unconfirmed} دفعة لسه ما اتأكدتش استلامها. أكّدها الأول.`);
  const done = o.installations[0];
  if (!done?.finishedAt) throw new WorkflowError("التركيب لسه ما اتأكدش");

  const reason = exceptionReason?.trim();
  const exception = f.remaining > 0 && actor.role === "ADMIN" && !!reason;
  if (f.remaining > 0 && !exception)
    throw new WorkflowError(actor.role === "ADMIN" ? `في مبلغ متبقي ${f.remaining}. سجّل التحصيل أو اكتب سبب الاستثناء.` : `في مبلغ متبقي ${f.remaining}. لازم يتحصّل أو الأدمن يعتمد استثناء.`);
  assertTransition(orderMachine as any, o.status as any, "COMPLETED", actor, { remaining: f.remaining, adminException: exception });

  const w = warrantyPeriod(done.finishedAt, 3);
  await db.$transaction([
    db.order.update({ where: { id: orderId }, data: { status: "COMPLETED", closedAt: new Date() } }),
    db.warranty.create({ data: { orderId, startDate: w.startDate, endDate: w.endDate, months: 3 } }),
    db.activity.create({ data: { entity: "order", entityId: orderId, orderId, userId: actor.id, action: "transition", fromState: o.status, toState: "COMPLETED", note: `إجمالي المدفوع ${f.paid} ج.م${exception ? ` — استثناء رصيد متبقي ${f.remaining}` : ""}`, reason: exception ? reason : undefined } }),
    db.activity.create({ data: { entity: "warranty", entityId: orderId, orderId, userId: actor.id, action: "create", note: `3 شهور من تاريخ التركيب` } }),
  ]);
  await notify(o.salesRepId, `أوردر ${o.number} اتقفل وبدأ الضمان`, `/orders/${orderId}`);
}

export async function financeDashboard() {
  const [pendingQuotations, pendingPurchases, orders, recent, poRows, expRows] = await Promise.all([
    db.quotation.count({ where: { status: "PENDING_ACCOUNTING" } }),
    db.purchaseOrder.count({ where: { status: "PENDING_APPROVAL" } }),
    db.order.findMany({
      where: { status: { not: "CANCELLED" } }, orderBy: { createdAt: "desc" },
      select: { id: true, number: true, status: true, totalPrice: true, customer: { select: { name: true } }, payments: { select: { amount: true } } },
    }),
    db.payment.findMany({ orderBy: { paidAt: "desc" }, take: 15, include: { order: { select: { id: true, number: true, customer: { select: { name: true } } } } } }),
    db.purchaseOrder.findMany({ where: { status: { notIn: ["CANCELLED", "DRAFT", "REJECTED", "CHANGES_REQUESTED"] }, order: { status: { not: "CANCELLED" } } }, select: { totalCost: true } }),
    db.expense.findMany({ where: { order: { status: { not: "CANCELLED" } } }, select: { amount: true } }),
  ]);
  const pendingConfirm = await db.payment.findMany({
    where: { confirmedAt: null }, orderBy: { paidAt: "asc" }, take: 30,
    include: { order: { select: { id: true, number: true, customer: { select: { name: true } } } } },
  });
  const rows = orders.map(o => {
    const paid = sumMoney(o.payments.map(p => Number(p.amount)));
    return { id: o.id, number: o.number, status: o.status, customer: o.customer.name, total: Number(o.totalPrice), paid, remaining: subMoney(Number(o.totalPrice), paid) };
  });
  const salesTotal = sumMoney(rows.map(r => r.total));
  const collected = sumMoney(rows.map(r => r.paid));
  const purchaseCost = sumMoney(poRows.map(p => Number(p.totalCost)));
  const expenses = sumMoney(expRows.map(e => Number(e.amount)));
  return {
    pendingQuotations, pendingPurchases,
    pendingConfirm: pendingConfirm.map(p => ({ id: p.id, receiptNo: p.receiptNo, amount: Number(p.amount), method: p.method, orderId: p.order.id, orderNumber: p.order.number, customer: p.order.customer.name })),
    needsReview: rows.filter(r => r.status === "PENDING_COLLECTION"),
    receivables: rows.filter(r => r.remaining > 0).sort((a, b) => b.remaining - a.remaining).slice(0, 50),
    recent: recent.map(p => ({ id: p.id, receiptNo: p.receiptNo, amount: Number(p.amount), method: p.method, kind: p.kind, paidAt: p.paidAt, orderId: p.order.id, orderNumber: p.order.number, customer: p.order.customer.name })),
    totals: { salesTotal, collected, receivables: subMoney(salesTotal, collected), purchaseCost, expenses, estimatedProfit: subMoney(salesTotal, sumMoney([purchaseCost, expenses])) },
  };
}

export const listWarranties = () =>
  db.warranty.findMany({
    orderBy: { endDate: "asc" }, take: 300,
    include: { order: { select: { id: true, number: true, customer: { select: { name: true, phone: true } }, tickets: { where: { status: "OPEN" }, select: { id: true } } } } },
  });

export const listTickets = (orderId: string) => db.serviceTicket.findMany({ where: { orderId }, orderBy: { createdAt: "desc" } });

export async function createTicket(actor: Actor, orderId: string, d: { kind: "MAINTENANCE" | "COMPLAINT"; details: string }) {
  requirePermission(actor, "customer:manage");
  if (!d.details.trim()) throw new WorkflowError("اكتب التفاصيل");
  if (!(await db.order.findUnique({ where: { id: orderId }, select: { id: true } }))) throw new WorkflowError("الأوردر مش موجود");
  const t = await db.serviceTicket.create({ data: { orderId, kind: d.kind, details: d.details.trim() } });
  await db.activity.create({ data: { entity: "ticket", entityId: t.id, orderId, userId: actor.id, action: "create", note: `${d.kind === "COMPLAINT" ? "شكوى" : "صيانة"}: ${d.details.trim().slice(0, 80)}` } });
}

export async function closeTicket(actor: Actor, ticketId: string) {
  requirePermission(actor, "customer:manage");
  const t = await db.serviceTicket.findUnique({ where: { id: ticketId } });
  if (!t) throw new WorkflowError("الطلب مش موجود");
  await db.serviceTicket.update({ where: { id: ticketId }, data: { status: "CLOSED" } });
  await db.activity.create({ data: { entity: "ticket", entityId: ticketId, orderId: t.orderId, userId: actor.id, action: "close", note: t.details.slice(0, 60) } });
}
