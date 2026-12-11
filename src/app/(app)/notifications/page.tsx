import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listNotifications } from "@/services/notification.service";
import { fmtDateTime } from "@/lib/time";
import { ActionForm } from "@/components/ActionForm";
import { markAllReadAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const me = await getCurrentUser();
  if (!me) redirect("/login");
  const items = await listNotifications(me.id);
  const unread = items.filter(n => !n.read).length;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl">الإشعارات</h1>
        {unread > 0 && <ActionForm action={markAllReadAction} submit="تعليم الكل كمقروء" secondary className="grid" />}
      </div>
      <ul className="mt-6 grid gap-2 max-w-2xl">
        {items.map(n => {
          const body = (
            <>
              <p className={n.read ? "" : "font-semibold"}>{!n.read && <span aria-label="غير مقروء" className="inline-block size-2 rounded-full bg-gold-500 me-2" />}{n.title}</p>
              <p className="text-sm opacity-60">{fmtDateTime.format(n.createdAt)}</p>
            </>
          );
          return (
            <li key={n.id} className="rounded-md border p-3" style={{ borderColor: n.read ? "var(--line)" : "var(--color-gold-500)", background: "var(--surface)" }}>
              {n.link ? <Link href={`/notifications/open/${n.id}`} className="block">{body}</Link> : body}
            </li>
          );
        })}
        {items.length === 0 && <li className="opacity-70">مفيش إشعارات لسه.</li>}
      </ul>
    </>
  );
}
