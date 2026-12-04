import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { Sidebar } from "@/components/Sidebar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <div className="md:flex min-h-screen">
      <Sidebar user={{ ...user, permissionOverrides: user.permissionOverrides as any }} />
      <main className="flex-1 p-6 md:p-10">{children}</main>
    </div>
  );
}
