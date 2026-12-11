import { INSPECTION_STATUS, QUOTATION_STATUS, ORDER_STATUS, PO_STATUS, INSTALL_STATUS } from "./labels";

export interface Act { entity: string; action: string; fromState: string | null; toState: string | null; note: string | null; reason: string | null }

const MAPS: Record<string, Record<string, { label: string }>> = {
  inspection: INSPECTION_STATUS, quotation: QUOTATION_STATUS, order: ORDER_STATUS, purchase: PO_STATUS, installation: INSTALL_STATUS,
};
const ENTITY: Record<string, string> = { inspection: "معاينة", quotation: "عرض سعر", order: "الأوردر", purchase: "طلب شراء", installation: "تركيب", payment: "تحصيل", expense: "مصروف", warranty: "ضمان", ticket: "صيانة" };
const st = (entity: string, s: string | null) => (s ? MAPS[entity]?.[s]?.label ?? s : "");

export const entityLabel = (e: string) => ENTITY[e] ?? e;

export function describeActivity(a: Act): string {
  const arrow = `${st(a.entity, a.fromState)} ← ${st(a.entity, a.toState)}`;
  switch (`${a.entity}:${a.action}`) {
    case "inspection:create": return `إنشاء طلب المعاينة (${st("inspection", a.toState)})`;
    case "inspection:schedule": return "تحديد موعد المعاينة";
    case "inspection:reschedule": return "إعادة جدولة المعاينة";
    case "inspection:assign": return `ترتيب الفني — ${a.note ?? ""}`;
    case "inspection:measurement-add": return `تسجيل مقاس: ${a.note}`;
    case "inspection:measurement-delete": return `مسح مقاس: ${a.note}`;
    case "inspection:fee-paid": return "تسجيل دفع سعر المعاينة";
    case "quotation:create": return "إنشاء مسودة عرض السعر";
    case "quotation:update": return "تعديل المسودة";
    case "quotation:new-version": return `نسخة جديدة: ${a.note}`;
    case "quotation:superseded": return a.note ?? "اتحل محلها نسخة جديدة";
    case "order:create": return `إنشاء الأوردر التنفيذي — ${a.note ?? ""}`;
    case "order:status-sync": return `حالة الأوردر: ${arrow}`;
    case "order:cancel": return "إلغاء الأوردر";
    case "purchase:create": return `إنشاء طلب الشراء — ${a.note ?? ""}`;
    case "purchase:update": return `تعديل طلب الشراء — ${a.note ?? ""}`;
    case "installation:create": return `إنشاء طلب التركيب (${st("installation", a.toState)})`;
    case "installation:schedule": return "تحديد موعد التركيب";
    case "installation:reschedule": return "إعادة جدولة التركيب";
    case "installation:assign": return `ترتيب فني التركيب — ${a.note ?? ""}`;
    case "payment:create": return `تسجيل دفعة: ${a.note}`;
    case "expense:create": return `تسجيل مصروف: ${a.note}`;
    case "warranty:create": return `بدء الضمان — ${a.note ?? ""}`;
    case "ticket:create": return `طلب ${a.note}`;
    case "ticket:close": return `قفل طلب صيانة: ${a.note ?? ""}`;
    default:
      if (a.action === "transition") return a.entity === "order" && a.note ? `${arrow} — ${a.note}` : arrow;
      return a.action;
  }
}
