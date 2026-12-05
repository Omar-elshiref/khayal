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
