import { db } from "@/lib/db";

export async function getOverviewCounts() {
  const [customers, newInspections, pendingQuotations, openOrders] = await Promise.all([
    db.customer.count(),
    db.inspection.count({ where: { status: "NEW" } }),
    db.quotation.count({ where: { status: "PENDING_ACCOUNTING" } }),
    db.order.count({ where: { status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
  ]);
  return { customers, newInspections, pendingQuotations, openOrders };
}
