import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { can } from "@/lib/rbac";

export interface TaskItem { label: string; count: number; href: string }
export interface TaskGroup { title: string; items: TaskItem[] }
type Def = [string, Promise<number>, string];

/** "What needs me today": counts of the work waiting on each role, each one linking to the filtered list. */
export async function dashboardTasks(actor: Actor): Promise<TaskGroup[]> {
  const groups: TaskGroup[] = [];
  const add = async (title: string, defs: Def[]) => {
    const counts = await Promise.all(defs.map(d => d[1]));
    groups.push({ title, items: defs.map((d, i) => ({ label: d[0], count: counts[i], href: d[2] })) });
  };
  const insp = (where: Prisma.InspectionWhereInput) => db.inspection.count({ where });
  const quo = (status: string | string[]) => db.quotation.count({ where: { status: Array.isArray(status) ? { in: status as any } : (status as any) } });
  const ord = (status: string | string[]) => db.order.count({ where: { status: Array.isArray(status) ? { in: status as any } : (status as any) } });
  const po = (status: string | string[]) => db.purchaseOrder.count({ where: { status: Array.isArray(status) ? { in: status as any } : (status as any) } });
  const ins = (status: string | string[], extra: Prisma.InstallationWhereInput = {}) => db.installation.count({ where: { status: Array.isArray(status) ? { in: status as any } : (status as any), ...extra } });

  const coordinator = can(actor, "inspection:create") || can(actor, "inspection:assign") || can(actor, "installation:schedule") || can(actor, "installation:assign");

  if (can(actor, "quotation:create")) {
    await add("المبيعات", [
      ["طلبات زيارة عند مدير المشتريات", insp({ status: { in: ["NEW", "SCHEDULED", "ASSIGNED"] } }), "/inspections"],
      ["زيارات اتنفذت ومحتاجة عرض سعر", insp({ status: "DONE", quotations: { none: {} } }), "/inspections?status=DONE"],
      ["عروض محتاجة تعديل", quo(["ACCOUNTING_REJECTED", "ACCOUNTING_CHANGES_REQUESTED", "CUSTOMER_CHANGES_REQUESTED"]), "/quotations"],
      ["عروض اعتمدتها الحسابات (ابعتها للعميل)", quo("ACCOUNTING_APPROVED"), "/quotations?status=ACCOUNTING_APPROVED"],
      ["عروض مستنية رد العميل", quo(["SENT_TO_CUSTOMER", "NO_RESPONSE"]), "/quotations?status=SENT_TO_CUSTOMER"],
      ["أوردرات عند المورد (طلب / تصنيع)", ord(["ORDERED_FROM_SUPPLIER", "IN_PRODUCTION", "READY_TO_RECEIVE"]), "/orders"],
      ["أوردرات جاهزة للتركيب (بلّغ العميل واحجز)", ord("READY_FOR_INSTALL"), "/orders?status=READY_FOR_INSTALL"],
    ]);
  }
  if (can(actor, "purchase:update-status") || can(actor, "inspection:assign")) {
    await add("المشتريات", [
      ["زيارات محتاجة تحديد فني", insp({ status: "SCHEDULED" }), "/inspections?status=SCHEDULED"],
      ["زيارات مستنية التنفيذ", insp({ status: { in: ["ASSIGNED", "CONFIRMED"] } }), "/inspections"],
      ["أوامر شراء محتاجة استكمال", po(["DRAFT", "CHANGES_REQUESTED", "REJECTED"]), "/purchasing"],
      ["أوامر شراء معتمدة (اطلب من المورد)", po("APPROVED"), "/purchasing?status=APPROVED"],
      ["عند المورد (طلب / تصنيع)", po(["PURCHASED", "IN_PRODUCTION"]), "/purchasing"],
      ["أوامر شراء متأخرة عن التسليم", db.purchaseOrder.count({ where: { status: { in: ["APPROVED", "PURCHASED", "IN_PRODUCTION"] }, expectedDelivery: { lt: new Date() } } }), "/purchasing"],
      ["تركيبات محتاجة تحديد فني", ins("SCHEDULED"), "/installations?status=SCHEDULED"],
      ["تركيبات مستنية التنفيذ", ins(["ASSIGNED", "WAITING", "IN_PROGRESS"]), "/installations"],
      ["أوردرات بانتظار التحصيل", ord("PENDING_COLLECTION"), "/orders?status=PENDING_COLLECTION"],
    ]);
  }
  if (can(actor, "finance:view") || can(actor, "quotation:review")) {
    await add("الحسابات", [
      ["عروض أسعار مستنية مراجعتك", quo("PENDING_ACCOUNTING"), "/quotations?status=PENDING_ACCOUNTING"],
      ["أوامر شراء مستنية موافقتك", po("PENDING_APPROVAL"), "/purchasing?status=PENDING_APPROVAL"],
      ["دفعات مستنية تأكيد الاستلام", db.payment.count({ where: { confirmedAt: null } }), "/finance"],
      ["أوردرات للمراجعة والإغلاق", ord("PENDING_COLLECTION"), "/orders?status=PENDING_COLLECTION"],
    ]);
  }
  if (can(actor, "inspection:execute") && !coordinator) {
    await add("مهامي", [
      ["زيارات مسندة لي", insp({ technicianId: actor.id, status: { in: ["ASSIGNED", "CONFIRMED"] } }), "/inspections"],
      ["تركيبات مسندة لي", ins(["ASSIGNED", "WAITING", "IN_PROGRESS"], { technicianId: actor.id }), "/installations"],
    ]);
  }
  return groups;
}
