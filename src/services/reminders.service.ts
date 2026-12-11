import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/time";

const HOUR = 3600_000;

/** Same reminder is not sent twice to the same person inside `windowHours`. */
async function once(userId: string | null | undefined, title: string, link: string, windowHours: number) {
  if (!userId) return 0;
  const dup = await db.notification.findFirst({ where: { userId, title, createdAt: { gt: new Date(Date.now() - windowHours * HOUR) } }, select: { id: true } });
  if (dup) return 0;
  await db.notification.create({ data: { userId, title, link } });
  return 1;
}

/** Run once a day by the cron route: upcoming appointments, late suppliers, warranties about to end. */
export async function runReminders() {
  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * HOUR);
  const in14d = new Date(now.getTime() + 14 * 24 * HOUR);
  const counts = { inspections: 0, installations: 0, latePurchases: 0, warranties: 0 };

  const inspections = await db.inspection.findMany({
    where: { status: { in: ["SCHEDULED", "ASSIGNED", "CONFIRMED"] }, scheduledAt: { gte: now, lte: in24h } },
    select: { id: true, number: true, scheduledAt: true, technicianId: true, salesRepId: true },
  });
  for (const i of inspections) {
    const title = `تذكير: معاينة رقم ${i.number} موعدها ${fmtDateTime.format(i.scheduledAt!)}`;
    for (const u of [i.technicianId, i.salesRepId]) counts.inspections += await once(u, title, `/inspections/${i.id}`, 20);
  }

  const installs = await db.installation.findMany({
    where: { status: { in: ["SCHEDULED", "ASSIGNED", "WAITING"] }, scheduledAt: { gte: now, lte: in24h } },
    select: { id: true, scheduledAt: true, technicianId: true, order: { select: { number: true, salesRepId: true } } },
  });
  for (const i of installs) {
    const title = `تذكير: تركيب أوردر ${i.order.number} موعده ${fmtDateTime.format(i.scheduledAt!)}`;
    for (const u of [i.technicianId, i.order.salesRepId]) counts.installations += await once(u, title, `/installations/${i.id}`, 20);
  }

  const buyers = await db.user.findMany({ where: { role: "PURCHASING", active: true }, select: { id: true } });
  const late = await db.purchaseOrder.findMany({
    where: { status: { in: ["APPROVED", "PURCHASED", "IN_PRODUCTION", "READY"] }, expectedDelivery: { lt: now }, order: { status: { not: "CANCELLED" } } },
    select: { id: true, number: true, supplier: { select: { name: true } }, order: { select: { salesRepId: true } } },
  });
  for (const p of late) {
    const title = `تأخر طلب شراء رقم ${p.number} (${p.supplier?.name ?? "—"}) عن موعد التسليم`;
    for (const u of [...buyers.map(b => b.id), p.order.salesRepId]) counts.latePurchases += await once(u, title, `/purchasing/${p.id}`, 44);
  }

  const warranties = await db.warranty.findMany({
    where: { active: true, endDate: { gte: now, lte: in14d } },
    select: { endDate: true, order: { select: { id: true, number: true, salesRepId: true } } },
  });
  for (const w of warranties) {
    const title = `الضمان على أوردر ${w.order.number} بينتهي ${fmtDateTime.format(w.endDate).split("،")[0]}`;
    counts.warranties += await once(w.order.salesRepId, title, `/orders/${w.order.id}`, 160);
  }
  return counts;
}
