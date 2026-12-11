import { db } from "@/lib/db";

export const notify = (userId: string | null | undefined, title: string, link?: string) =>
  userId ? db.notification.create({ data: { userId, title, link } }) : Promise.resolve();

export const unreadCount = (userId: string) => db.notification.count({ where: { userId, read: false } });

export const listNotifications = (userId: string) =>
  db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 });

/** Marks one of the user's own notifications as read and returns its link. */
export async function openNotification(userId: string, id: string) {
  const n = await db.notification.findFirst({ where: { id, userId } });
  if (n && !n.read) await db.notification.update({ where: { id }, data: { read: true } });
  return n;
}

export const markAllRead = (userId: string) => db.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
