"use client";
import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/lib/form";

/** Small reusable wrapper: runs a server action, shows its error / success message. */
export function ActionForm({ action, children, submit, secondary, className = "grid gap-3" }: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  children?: ReactNode; submit: string; secondary?: boolean; className?: string;
}) {
  const [s, run, pending] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={run} className={className}>
      {children}
      {s.error && <p role="alert" className="text-danger">{s.error}</p>}
      {s.ok && <p className="text-ok">{s.ok}</p>}
      <button disabled={pending}
        className={`justify-self-start rounded-md px-4 py-2 disabled:opacity-60 ${secondary ? "border border-brown-900" : "bg-brown-900 text-gold-500"}`}>
        {pending ? "ثانية..." : submit}
      </button>
    </form>
  );
}
