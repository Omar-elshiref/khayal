import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { db } from "@/lib/db";
import { asActor } from "@/lib/actor";
import { can } from "@/lib/rbac";
import { NewInspectionForm } from "./NewForm";

export const dynamic = "force-dynamic";

export default async function NewInspection({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const me = await getCurrentUser();
  if (!me || !can(asActor(me), "inspection:create")) redirect("/inspections");
  const { customer } = await searchParams;
  const customers = await db.customer.findMany({ orderBy: { createdAt: "desc" }, take: 500, select: { id: true, name: true, phone: true } });
  return (
    <>
      <h1 className="font-display text-3xl">طلب رفع مقاسات / معاينة</h1>
      <p className="mt-2 opacity-70">الطلب بيروح لمدير المشتريات عشان يرتب الفني ويأكد الموعد.</p>
      <div className="mt-6"><NewInspectionForm customers={customers} defaultCustomer={customer} /></div>
    </>
  );
}
