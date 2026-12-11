export type Role = "ADMIN" | "SALES" | "ACCOUNTING" | "PURCHASING" | "TECHNICIAN";

export const PERMISSIONS = [
  "customer:manage", "inspection:create", "inspection:assign", "inspection:execute",
  "quotation:create", "quotation:review", "quotation:customer-decision", "order:convert",
  "order:amend", "order:cancel", "order:override-stage",
  "purchase:create", "purchase:review", "purchase:update-status",
  "installation:schedule", "installation:assign", "installation:execute",
  "payment:record", "payment:confirm", "expense:record", "order:close", "finance:view",
  "catalog:manage", "supplier:manage", "user:manage", "audit:view", "report:view",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_DEFAULTS: Record<Role, readonly Permission[]> = {
  ADMIN: PERMISSIONS,
  SALES: [
    "customer:manage", "inspection:create", "quotation:create",
    "quotation:customer-decision", "order:convert", "installation:schedule",
  ],
  ACCOUNTING: ["quotation:review", "purchase:review", "payment:record", "payment:confirm", "expense:record", "order:close", "finance:view", "report:view"],
  PURCHASING: ["purchase:create", "purchase:update-status", "supplier:manage", "inspection:assign", "installation:assign", "payment:record"],
  TECHNICIAN: ["inspection:execute", "installation:execute"],
};

export interface UserLike { role: Role; permissionOverrides?: { grant?: Permission[]; revoke?: Permission[] } | null }

export function can(user: UserLike, perm: Permission): boolean {
  if (user.permissionOverrides?.revoke?.includes(perm)) return false;
  if (user.permissionOverrides?.grant?.includes(perm)) return true;
  return ROLE_DEFAULTS[user.role].includes(perm);
}

/** Server-side guard: call at the top of every server action / route handler. */
export function requirePermission(user: UserLike | null, perm: Permission): asserts user is UserLike {
  if (!user || !can(user, perm)) throw new Error("FORBIDDEN");
}
