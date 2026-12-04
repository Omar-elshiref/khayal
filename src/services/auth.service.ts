import bcrypt from "bcryptjs";
import { cache } from "react";
import { db } from "@/lib/db";
import { readSession } from "@/lib/session";

export async function authenticate(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  // Compare even when the user is missing, so response time doesn't reveal which emails exist.
  const hash = user?.passwordHash ?? "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi";
  const match = await bcrypt.compare(password, hash);
  if (!user || !match || !user.active) return null;
  return user;
}

/** Current logged-in user, re-read from the DB on each request so deactivation and role changes apply immediately. */
export const getCurrentUser = cache(async () => {
  const uid = await readSession();
  if (!uid) return null;
  const user = await db.user.findUnique({
    where: { id: uid },
    select: { id: true, name: true, email: true, role: true, active: true, permissionOverrides: true },
  });
  return user && user.active ? user : null;
});
