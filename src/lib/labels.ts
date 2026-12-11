export const INSPECTION_STATUS = {
  NEW: { label: "جديد (من غير موعد)", tone: "bg-gold-100 text-brown-900" },
  SCHEDULED: { label: "عند مدير المشتريات", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  ASSIGNED: { label: "تم تحديد الفني", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  CONFIRMED: { label: "تم تأكيد الموعد", tone: "bg-[#dcefe2] text-[#245a35]" },
  DONE: { label: "تمت الزيارة", tone: "bg-ok text-white" },
  NOT_DONE: { label: "لم تتم الزيارة", tone: "bg-danger text-white" },
  POSTPONED: { label: "مؤجل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  CANCELLED: { label: "ملغي", tone: "bg-brown-700 text-gold-100" },
} as const;

export const INSPECTION_TYPE = { INSPECTION: "معاينة (صيانة)", MEASUREMENT: "رفع مقاسات (ستائر)" } as const;
export const JOB_KIND = { CURTAINS: "ستائر", MAINTENANCE: "صيانة", ACCESSORY: "قطعة إكسسوار" } as const;
export type JobKindKey = keyof typeof JOB_KIND;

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

export const ORDER_STATUS = {
  NEW: { label: "جديد", tone: "bg-gold-100 text-brown-900" },
  AWAITING_PURCHASE_APPROVAL: { label: "أمر الشراء عند الحسابات", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  PURCHASE_APPROVED: { label: "اتعتمد أمر الشراء", tone: "bg-[#dcefe2] text-[#245a35]" },
  ORDERED_FROM_SUPPLIER: { label: "تم الطلب من المورد", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  IN_PRODUCTION: { label: "جاري التصنيع", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  READY_TO_RECEIVE: { label: "تم التصنيع", tone: "bg-[#dcefe2] text-[#245a35]" },
  RECEIVED: { label: "تم الاستلام", tone: "bg-[#dcefe2] text-[#245a35]" },
  READY_FOR_INSTALL: { label: "تم التصنيع — جاهز للتركيب", tone: "bg-ok text-white" },
  INSTALL_SCHEDULED: { label: "تم تحديد التركيب", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  INSTALLING: { label: "جاري التركيب", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  INSTALLED: { label: "تم التركيب", tone: "bg-[#dcefe2] text-[#245a35]" },
  PENDING_COLLECTION: { label: "بانتظار التحصيل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  COMPLETED: { label: "مكتمل", tone: "bg-ok text-white" },
  POSTPONED: { label: "مؤجل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  CANCELLED: { label: "ملغي", tone: "bg-brown-700 text-gold-100" },
} as const;
export type OrderStatusKey = keyof typeof ORDER_STATUS;

export const PO_STATUS = {
  DRAFT: { label: "مسودة", tone: "bg-gold-100 text-brown-900" },
  PENDING_APPROVAL: { label: "في انتظار الحسابات", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  APPROVED: { label: "معتمد - بانتظار الطلب من المورد", tone: "bg-[#dcefe2] text-[#245a35]" },
  REJECTED: { label: "رفضته الحسابات", tone: "bg-danger text-white" },
  CHANGES_REQUESTED: { label: "الحسابات طلبت تعديل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  AWAITING_PURCHASE: { label: "بانتظار الشراء", tone: "bg-[#dcefe2] text-[#245a35]" },
  PURCHASED: { label: "تم الطلب من المورد", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  IN_PRODUCTION: { label: "جاري التصنيع", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  READY: { label: "تم التصنيع", tone: "bg-[#dcefe2] text-[#245a35]" },
  RECEIVED: { label: "تم الاستلام", tone: "bg-ok text-white" },
  POSTPONED: { label: "مؤجل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  CANCELLED: { label: "ملغي", tone: "bg-brown-700 text-gold-100" },
} as const;
export type PoStatusKey = keyof typeof PO_STATUS;

export const INSTALL_STATUS = {
  NOT_SCHEDULED: { label: "لم يتم تحديد موعد", tone: "bg-gold-100 text-brown-900" },
  SCHEDULED: { label: "عند مدير المشتريات", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  ASSIGNED: { label: "تم تحديد الفني", tone: "bg-[#e3ecf5] text-[#1f3d5a]" },
  WAITING: { label: "تم تأكيد الموعد", tone: "bg-[#dcefe2] text-[#245a35]" },
  IN_PROGRESS: { label: "جاري التركيب", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  DONE: { label: "تم التركيب", tone: "bg-ok text-white" },
  POSTPONED: { label: "مؤجل", tone: "bg-[#f6e7c8] text-[#6b4a0f]" },
  FAILED: { label: "تعذر التركيب", tone: "bg-danger text-white" },
} as const;
export type InstallStatusKey = keyof typeof INSTALL_STATUS;

export const PAYMENT_KIND = { DEPOSIT: "دفعة مقدمة", INSTALLMENT: "دفعة", FINAL: "الدفعة النهائية" } as const;
export const PAYMENT_METHODS = ["كاش", "تحويل بنكي", "إنستاباي", "فودافون كاش", "شيك", "فيزا"] as const;
export const EXPENSE_KIND = { INSTALLATION: "تركيب", TRANSPORT: "نقل", OTHER: "مصروفات أخرى" } as const;
export const TICKET_KIND = { MAINTENANCE: "صيانة", COMPLAINT: "شكوى" } as const;

export const REQUEST_KIND_LABEL = { CURTAINS: "ستائر", MAINTENANCE: "صيانة", ACCESSORY: "قطعة إكسسوار" } as const;
export type RequestKindKey = keyof typeof REQUEST_KIND_LABEL;
