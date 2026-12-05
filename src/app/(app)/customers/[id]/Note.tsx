"use client";
import { useActionState } from "react";
import { addNoteAction } from "../actions";
import type { FormState } from "@/lib/form";

export function NoteForm({ id }: { id: string }) {
  const [s, action, pending] = useActionState<FormState, FormData>(addNoteAction.bind(null, id), {});
  return (
    <form action={action} className="grid gap-2 max-w-xl">
      <textarea key={s.ok ? Math.random() : "n"} name="note" rows={2} required placeholder="اتصلت بالعميل واتفقنا على..." className="rounded-md border px-3 py-2.5 bg-white text-brown-900" />
      {s.error && <p role="alert" className="text-danger">{s.error}</p>}
      <button disabled={pending} className="justify-self-start rounded-md border border-brown-900 px-4 py-2 disabled:opacity-60">إضافة للسجل</button>
    </form>
  );
}
