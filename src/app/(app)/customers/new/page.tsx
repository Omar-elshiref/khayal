"use client";
import { CustomerForm } from "../CustomerForm";
import { createCustomerAction } from "../actions";

export default function NewCustomer() {
  return (
    <>
      <h1 className="font-display text-3xl">عميل جديد</h1>
      <div className="mt-6"><CustomerForm action={createCustomerAction} submitLabel="حفظ العميل" /></div>
    </>
  );
}
