import { db } from "@/lib/db";

export const notify = (userId: string | null | undefined, title: string, link?: string) =>
  userId ? db.notification.create({ data: { userId, title, link } }) : Promise.resolve();
