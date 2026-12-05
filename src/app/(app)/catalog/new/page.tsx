import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { FabricForm } from "../FabricForm";
import { createFabricAction } from "../actions";

export default async function NewFabric() {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "catalog:manage")) redirect("/dashboard");
  return (
    <>
      <h1 className="font-display text-3xl">قماش جديد</h1>
      <div className="mt-6"><FabricForm action={createFabricAction} submit="حفظ القماش" /></div>
    </>
  );
}
