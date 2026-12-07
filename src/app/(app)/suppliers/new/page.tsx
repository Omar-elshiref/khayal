import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { SupplierForm } from "../SupplierForm";
import { createSupplierAction } from "../actions";

export default async function NewSupplier() {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "supplier:manage")) redirect("/dashboard");
  return (
    <>
      <h1 className="font-display text-3xl">مورد جديد</h1>
      <div className="mt-6"><SupplierForm action={createSupplierAction} submit="حفظ المورد" /></div>
    </>
  );
}
