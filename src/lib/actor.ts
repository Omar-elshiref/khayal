import type { Role, Permission } from "./rbac";

export interface Actor {
  id: string; name: string; role: Role;
  permissionOverrides?: { grant?: Permission[]; revoke?: Permission[] } | null;
}

export const asActor = (u: { id: string; name: string; role: Role; permissionOverrides: unknown }): Actor =>
  ({ id: u.id, name: u.name, role: u.role, permissionOverrides: u.permissionOverrides as Actor["permissionOverrides"] });
