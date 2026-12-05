import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { getFabric } from "@/services/fabric.service";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { FabricForm } from "../FabricForm";
import { updateFabricAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function EditFabric({ params }: { params: Promise<{ id: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "catalog:manage")) redirect("/dashboard");
  const { id } = await params;
  const f = await getFabric(id);
  if (!f) notFound();
  return (
    <>
      <h1 className="font-display text-3xl" dir="ltr">{f.code}</h1>
      <p className="mt-1 opacity-70">تغيير الأسعار بيتسجّل في سجل العمليات. الأوردرات القديمة مش بتتأثر لأن السعر بيتثبّت وقت العرض.</p>
      <div className="mt-6">
        <FabricForm action={updateFabricAction.bind(null, f.id)} submit="حفظ التعديلات"
          defaults={{ ...f, pricePerM2: Number(f.pricePerM2), costPerM2: Number(f.costPerM2) }} />
      </div>
    </>
  );
}
