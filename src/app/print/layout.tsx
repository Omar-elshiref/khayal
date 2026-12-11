import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";

export default async function PrintLayout({ children }: { children: React.ReactNode }) {
  if (!(await getCurrentUser())) redirect("/login");
  return <>{children}</>;
}
