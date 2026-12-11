// Printed on every document. Contact details come from environment variables (COMPANY_PHONE / COMPANY_ADDRESS / COMPANY_EMAIL).
export const company = {
  name: "خيال للديكور",
  nameEn: "Khayal Decor",
  phone: process.env.COMPANY_PHONE ?? "",
  address: process.env.COMPANY_ADDRESS ?? "",
  email: process.env.COMPANY_EMAIL ?? "",
};

// Default wording: review and edit these with the company before real use.
export const QUOTATION_TERMS = [
  "الأسعار بالجنيه المصري وتشمل البنود المذكورة في العرض فقط.",
  "العرض ساري حتى التاريخ المذكور أعلاه.",
  "المقاسات المعتمدة هي المقاسات المسجلة وقت المعاينة.",
  "يبدأ التنفيذ بعد موافقة العميل على عرض السعر.",
];

export const warrantyTerms = (orderNumber: number | string) => [
  "مدة الضمان 3 شهور من تاريخ التركيب المذكور في فاتورة البيع والشراء.",
  `عند فقد فاتورة البيع يتوجه العميل إلى مسؤول البيع والشراء في الشركة مع ذكر رقم الأوردر (${orderNumber})، ويتم التعامل بالفاتورة المسجلة على النظام.`,
  "عند انتهاء مدة الضمان يتم التعامل بشكل أساسي لعمل صيانة.",
];
