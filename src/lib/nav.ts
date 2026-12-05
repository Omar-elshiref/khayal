import type { Permission } from "./rbac";

export interface NavItem { href: string; label: string; permission?: Permission; anyOf?: Permission[]; ready: boolean }

// Flip `ready` to true as each module ships.
export const NAV: NavItem[] = [
  { href: "/dashboard", label: "لوحة التحكم", ready: true },
  { href: "/customers", label: "العملاء", permission: "customer:manage", ready: true },
  { href: "/inspections", label: "المعاينات", anyOf: ["inspection:create", "inspection:execute"], ready: true },
  { href: "/quotations", label: "عروض الأسعار", ready: false },
  { href: "/orders", label: "الأوردرات", ready: false },
  { href: "/purchasing", label: "المشتريات", permission: "purchase:create", ready: false },
  { href: "/installations", label: "التركيبات", ready: false },
  { href: "/finance", label: "الحسابات", permission: "finance:view", ready: false },
  { href: "/catalog", label: "الأقمشة والموردين", permission: "catalog:manage", ready: false },
  { href: "/users", label: "المستخدمين", permission: "user:manage", ready: true },
];

export const ROLE_LABEL = {
  ADMIN: "مدير النظام", SALES: "المبيعات", ACCOUNTING: "الحسابات",
  PURCHASING: "المشتريات", TECHNICIAN: "الفني",
} as const;
