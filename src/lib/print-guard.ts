import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { asActor } from "@/lib/actor";
import { can, type Permission } from "@/lib/rbac";

/** Printable pages follow exactly the same permissions as the screens they print. */
export async function printGuard(anyOf: Permission[]) {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const actor = asActor(me);
  if (!anyOf.some(p => can(actor, p))) redirect("/dashboard");
  return actor;
}
