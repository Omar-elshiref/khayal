"use client";
import Link from "next/link";
import { useActionState } from "react";
import type { FormState } from "@/lib/form";

const input = "rounded-md border px-3 py-2.5 bg-white text-brown-900";
export interface Defaults { name?: string; phone?: string; phone2?: string | null; address?: string; mapUrl?: string | null; notes?: string | null }

export function CustomerForm({ action: serverAction, defaults = {}, submitLabel }: {
  action: (s: FormState, fd: FormData) => Promise<FormState>; defaults?: Defaults; submitLabel: string;
}) {
  const [s, action, pending] = useActionState<FormState, FormData>(serverAction, {});
  return (
    <form action={action} className="grid gap-4 max-w-xl">
      <label className="grid gap-1">اسم العميل<input name="name" defaultValue={defaults.name} required className={input} /></label>
      <div className="grid sm:grid-cols-2 gap-4">
        <label className="grid gap-1">رقم الموبايل<input name="phone" defaultValue={defaults.phone} required inputMode="tel" dir="ltr" className={`${input} text-left`} /></label>
        <label className="grid gap-1">رقم إضافي (اختياري)<input name="phone2" defaultValue={defaults.phone2 ?? ""} inputMode="tel" dir="ltr" className={`${input} text-left`} /></label>
      </div>
      <label className="grid gap-1">العنوان بالتفصيل<textarea name="address" defaultValue={defaults.address} required rows={2} className={input} /></label>
      <label className="grid gap-1">رابط الموقع على Google Maps (اختياري)<input name="mapUrl" defaultValue={defaults.mapUrl ?? ""} dir="ltr" className={`${input} text-left`} /></label>
      <label className="grid gap-1">ملاحظات (اختياري)<textarea name="notes" defaultValue={defaults.notes ?? ""} rows={2} className={input} /></label>
      {s.error && (
        <p role="alert" className="text-danger">{s.error} {s.link && <Link href={s.link.href} className="underline">{s.link.label}</Link>}</p>
      )}
      {s.ok && <p className="text-ok">{s.ok}</p>}
      <button disabled={pending} className="rounded-md bg-brown-900 text-gold-500 py-2.5 disabled:opacity-60">{pending ? "ثانية..." : submitLabel}</button>
    </form>
  );
}
