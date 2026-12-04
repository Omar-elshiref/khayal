"use client";
import { useActionState } from "react";
import { updateUserAction, resetPasswordAction, type FormState } from "../actions";
import { ROLE_LABEL } from "@/lib/nav";
import { PERMISSIONS, type Permission } from "@/lib/rbac";
import { PERMISSION_LABEL } from "@/lib/rbac/labels";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";
type U = { id: string; name: string; role: keyof typeof ROLE_LABEL; active: boolean };
type Ov = { grant?: Permission[]; revoke?: Permission[] } | null;

export function EditForm({ user, overrides }: { user: U; overrides: Ov }) {
  const [s, action, pending] = useActionState<FormState, FormData>(updateUserAction.bind(null, user.id), {});
  const current = (p: Permission) => (overrides?.grant?.includes(p) ? "grant" : overrides?.revoke?.includes(p) ? "revoke" : "default");
  return (
    <form action={action} className="grid gap-4 max-w-xl">
      <label className="grid gap-1">الاسم<input name="name" defaultValue={user.name} required className={input} /></label>
      <label className="grid gap-1">الدور
        <select name="role" defaultValue={user.role} className={input}>
          {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={user.active} /> الحساب شغال</label>

      <fieldset className="grid gap-2">
        <legend className="font-medium mb-1">الصلاحيات (اترك "حسب الدور" إلا لو محتاج استثناء)</legend>
        {PERMISSIONS.map(p => (
          <label key={p} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2" style={{ borderColor: "var(--line)" }}>
            <span>{PERMISSION_LABEL[p]}</span>
            <select name={`perm:${p}`} defaultValue={current(p)} className="rounded border px-2 py-1 bg-white text-brown-900">
              <option value="default">حسب الدور</option>
              <option value="grant">مسموح</option>
              <option value="revoke">ممنوع</option>
            </select>
          </label>
        ))}
      </fieldset>

      {s.error && <p role="alert" className="text-danger">{s.error}</p>}
      {s.ok && <p className="text-ok">{s.ok}</p>}
      <button disabled={pending} className="rounded-md bg-brown-900 text-gold-500 py-2.5 disabled:opacity-60">{pending ? "ثانية..." : "حفظ"}</button>
    </form>
  );
}

export function ResetPasswordForm({ id }: { id: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(resetPasswordAction.bind(null, id), {});
  return (
    <form action={action} className="grid gap-3 max-w-md">
      <label className="grid gap-1">كلمة سر جديدة
        <input name="password" type="password" minLength={10} required autoComplete="new-password" dir="ltr" className={`${input} text-left`} />
      </label>
      {s.error && <p role="alert" className="text-danger">{s.error}</p>}
      {s.ok && <p className="text-ok">{s.ok}</p>}
      <button disabled={pending} className="rounded-md border border-brown-900 py-2.5 disabled:opacity-60">تغيير كلمة السر</button>
    </form>
  );
}
