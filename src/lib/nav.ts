import type { Permission } from "./rbac";

export interface NavItem { href: string; label: string; permission?: Permission; anyOf?: Permission[]; ready: boolean }

// Flip `ready` to true as each module ships.
export const NAV: NavItem[] = [
  { href: "/dashboard", label: "لوحة التحكم", ready: true },
  { href: "/customers", label: "العملاء", permission: "customer:manage", ready: true },
  { href: "/inspections", label: "رفع المقاسات والمعاينة", anyOf: ["inspection:create", "inspection:assign", "inspection:execute"], ready: true },
  { href: "/quotations", label: "عروض الأسعار", anyOf: ["quotation:create", "quotation:review"], ready: true },
  { href: "/orders", label: "الأوردرات", anyOf: ["order:convert", "purchase:create", "purchase:review", "finance:view", "installation:schedule"], ready: true },
  { href: "/purchasing", label: "طلبات الشراء", anyOf: ["purchase:create", "purchase:review"], ready: true },
  { href: "/suppliers", label: "الموردين", permission: "supplier:manage", ready: true },
  { href: "/installations", label: "التركيبات", anyOf: ["installation:schedule", "installation:assign", "installation:execute"], ready: true },
  { href: "/finance", label: "الحسابات", permission: "finance:view", ready: true },
  { href: "/warranties", label: "الضمان والصيانة", anyOf: ["customer:manage", "finance:view", "order:close"], ready: true },
  { href: "/catalog", label: "الأقمشة", permission: "catalog:manage", ready: true },
  { href: "/users", label: "المستخدمين", permission: "user:manage", ready: true },
];

export const ROLE_LABEL = {
  ADMIN: "مدير النظام", SALES: "المبيعات", ACCOUNTING: "الحسابات",
  PURCHASING: "المشتريات", TECHNICIAN: "الفني",
} as const;
