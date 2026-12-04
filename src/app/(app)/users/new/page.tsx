"use client";
import { useActionState } from "react";
import { createUserAction, type FormState } from "../actions";
import { ROLE_LABEL } from "@/lib/nav";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";

export default function NewUser() {
  const [s, action, pending] = useActionState<FormState, FormData>(createUserAction, {});
  return (
    <>
      <h1 className="font-display text-3xl">مستخدم جديد</h1>
      <form action={action} className="mt-6 grid gap-4 max-w-md">
        <label className="grid gap-1">الاسم<input name="name" required className={input} /></label>
        <label className="grid gap-1">الإيميل<input name="email" type="email" required dir="ltr" className={`${input} text-left`} /></label>
        <label className="grid gap-1">الدور
          <select name="role" className={input} defaultValue="SALES">
            {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="grid gap-1">كلمة السر (10 حروف على الأقل)
          <input name="password" type="password" minLength={10} required autoComplete="new-password" dir="ltr" className={`${input} text-left`} />
        </label>
        {s.error && <p role="alert" className="text-danger">{s.error}</p>}
        <button disabled={pending} className="rounded-md bg-brown-900 text-gold-500 py-2.5 disabled:opacity-60">{pending ? "ثانية..." : "إضافة"}</button>
      </form>
    </>
  );
}
