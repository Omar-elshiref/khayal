import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { Sidebar } from "@/components/Sidebar";
import { unreadCount } from "@/services/notification.service";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const unread = await unreadCount(user.id);
  return (
    <div className="md:flex min-h-screen">
      <Sidebar user={{ ...user, permissionOverrides: user.permissionOverrides as any }} unread={unread} />
      <main className="flex-1 p-6 md:p-10">{children}</main>
    </div>
  );
}
