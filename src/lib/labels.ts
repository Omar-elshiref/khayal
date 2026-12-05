export const INSPECTION_STATUS = {
  NEW: { label: "جديد", tone: "bg-gold-100 text-brown-900" },
  SCHEDULED: { label: "تم تحديد الموعد", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  ASSIGNED: { label: "تم إسناده للفني", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  CONFIRMED: { label: "تم تأكيد الموعد", tone: "bg-[#dcefe2] text-[#245a35]" },
  DONE: { label: "تم التنفيذ", tone: "bg-ok text-white" },
  NOT_DONE: { label: "لم يتم التنفيذ", tone: "bg-danger text-white" },
  POSTPONED: { label: "مؤجل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  CANCELLED: { label: "ملغي", tone: "bg-brown-700 text-gold-100" },
} as const;

export const INSPECTION_TYPE = { INSPECTION: "معاينة", MEASUREMENT: "رفع مقاسات" } as const;

export type InspectionStatusKey = keyof typeof INSPECTION_STATUS;

export const QUOTATION_STATUS = {
  DRAFT: { label: "مسودة", tone: "bg-gold-100 text-brown-900" },
  PENDING_ACCOUNTING: { label: "في انتظار الحسابات", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  ACCOUNTING_APPROVED: { label: "اعتمدتها الحسابات", tone: "bg-[#dcefe2] text-[#245a35]" },
  ACCOUNTING_REJECTED: { label: "رفضتها الحسابات", tone: "bg-danger text-white" },
  ACCOUNTING_CHANGES_REQUESTED: { label: "الحسابات طلبت تعديل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  SENT_TO_CUSTOMER: { label: "اتبعتت للعميل", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  CUSTOMER_APPROVED: { label: "العميل وافق", tone: "bg-ok text-white" },
  CUSTOMER_CHANGES_REQUESTED: { label: "العميل طلب تعديل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  CUSTOMER_REJECTED: { label: "العميل رفض", tone: "bg-danger text-white" },
  NO_RESPONSE: { label: "العميل لسه ما ردش", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  SUPERSEDED: { label: "نسخة قديمة", tone: "bg-brown-700 text-gold-100" },
  CONVERTED: { label: "اتحولت لأوردر", tone: "bg-ok text-white" },
} as const;
export type QuotationStatusKey = keyof typeof QUOTATION_STATUS;
