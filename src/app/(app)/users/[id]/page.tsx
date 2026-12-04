import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getUser } from "@/services/user.service";
import { can } from "@/lib/rbac";
import { EditForm, ResetPasswordForm } from "./EditForms";

export const dynamic = "force-dynamic";

export default async function EditUser({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(me as any, "user:manage")) redirect("/dashboard");
  const { id } = await params;
  const user = await getUser(id);
  if (!user) notFound();
  return (
    <>
      <h1 className="font-display text-3xl">{user.name}</h1>
      <p className="opacity-70 mt-1" dir="ltr">{user.email}</p>
      <div className="mt-8 grid gap-10">
        <EditForm user={user} overrides={user.permissionOverrides as any} />
        <section><h2 className="font-medium mb-3">إعادة تعيين كلمة السر</h2><ResetPasswordForm id={user.id} /></section>
      </div>
    </>
  );
}
