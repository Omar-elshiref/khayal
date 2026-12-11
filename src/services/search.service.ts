import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { normalizePhone } from "@/lib/phone";
import { parseNum } from "@/lib/num";

const TAKE = 10;
const ORDER_VIEWERS = ["order:convert", "purchase:create", "purchase:review", "finance:view", "installation:schedule"] as const;

/** One search box for everything a person is allowed to see: numbers, customer name or phone, supplier order number, fabric code. */
export async function searchAll(actor: Actor, raw: string) {
  const q = raw.trim();
  if (!q) return null;
  const num = parseNum(q);
  const n = Number.isInteger(num) && num > 0 && num < 2_000_000_000 ? num : null;
  const digits = normalizePhone(q);
  const phone = digits.length >= 4 ? digits : null;
  const text = { contains: q, mode: "insensitive" as const };
  const customerWhere = { OR: [{ name: text }, ...(phone ? [{ phone: { contains: phone } }, { phone2: { contains: phone } }] : [])] };
  const byNumber = n ? [{ number: n }] : [];

  const coordinator = can(actor, "inspection:create") || can(actor, "inspection:assign");
  const installCoordinator = can(actor, "installation:schedule") || can(actor, "installation:assign");
  const mineOnly = !coordinator && can(actor, "inspection:execute") ? { technicianId: actor.id } : {};

  const [customers, orders, quotations, inspections, purchases, installations, fabrics, suppliers] = await Promise.all([
    can(actor, "customer:manage")
      ? db.customer.findMany({ where: customerWhere, take: TAKE, orderBy: { createdAt: "desc" }, select: { id: true, name: true, phone: true } })
      : [],
    ORDER_VIEWERS.some(p => can(actor, p))
      ? db.order.findMany({
          where: { OR: [...byNumber, { customer: customerWhere }] }, take: TAKE, orderBy: { createdAt: "desc" },
          include: { customer: { select: { name: true, phone: true } }, warranty: { select: { id: true } } },
        })
      : [],
    can(actor, "quotation:create") || can(actor, "quotation:review")
      ? db.quotation.findMany({ where: { OR: [...byNumber, { customer: customerWhere }] }, take: TAKE, orderBy: { createdAt: "desc" }, include: { customer: { select: { name: true } } } })
      : [],
    coordinator || can(actor, "inspection:execute")
      ? db.inspection.findMany({ where: { AND: [{ OR: [...byNumber, { customer: customerWhere }] }, mineOnly] }, take: TAKE, orderBy: { createdAt: "desc" }, include: { customer: { select: { name: true } } } })
      : [],
    can(actor, "purchase:create") || can(actor, "purchase:review")
      ? db.purchaseOrder.findMany({
          where: { OR: [...byNumber, { supplierOrderNo: text }, ...(n ? [{ order: { number: n } }] : []), { order: { customer: customerWhere } }] },
          take: TAKE, orderBy: { createdAt: "desc" }, include: { order: { select: { number: true, customer: { select: { name: true } } } }, supplier: { select: { name: true } } },
        })
      : [],
    installCoordinator || can(actor, "installation:execute")
      ? db.installation.findMany({
          where: { AND: [{ OR: [...byNumber, ...(n ? [{ order: { number: n } }] : []), { order: { customer: customerWhere } }] }, installCoordinator ? {} : { technicianId: actor.id }] },
          take: TAKE, orderBy: { createdAt: "desc" }, include: { order: { select: { number: true, customer: { select: { name: true } } } } },
        })
      : [],
    can(actor, "catalog:manage")
      ? db.fabric.findMany({ where: { OR: [{ code: text }, { name: text }] }, take: TAKE, orderBy: { code: "asc" }, select: { id: true, code: true, name: true } })
      : [],
    can(actor, "supplier:manage")
      ? db.supplier.findMany({ where: { name: text }, take: TAKE, select: { id: true, name: true } })
      : [],
  ]);
  return { customers, orders, quotations, inspections, purchases, installations, fabrics, suppliers };
}
