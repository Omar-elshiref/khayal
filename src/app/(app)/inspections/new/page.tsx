import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listTechnicians } from "@/services/inspection.service";
import { db } from "@/lib/db";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { NewInspectionForm } from "./NewForm";

export const dynamic = "force-dynamic";

export default async function NewInspection({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "inspection:create")) redirect("/inspections");
  const { customer } = await searchParams;
  const [customers, technicians] = await Promise.all([
    db.customer.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { id: true, name: true, phone: true } }),
    listTechnicians(),
  ]);
  return (
    <>
      <h1 className="font-display text-3xl">طلب معاينة جديد</h1>
      <div className="mt-6">
        <NewInspectionForm customers={customers} technicians={technicians} defaultCustomer={customer} />
      </div>
    </>
  );
}
