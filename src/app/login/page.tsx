"use client";
import { useActionState } from "react";
import { login, type LoginState } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <main className="min-h-screen grid md:grid-cols-2 bg-brown-900">
      <section
        className="hidden md:block bg-cover bg-center"
        style={{ backgroundImage: "url(/brand/logo-gold-on-brown-pattern.jpeg)" }}
        aria-hidden
      />
      <section className="flex flex-col justify-center px-8 py-12 sm:px-16">
        {/* mix-blend-lighten drops the logo's black box onto the brown background */}
        <img src="/brand/logo-gold-on-black.jpeg" alt="خيال للديكور" className="w-48 mx-auto mix-blend-lighten md:hidden" />
        <h1 className="font-display text-3xl text-gold-500 mt-6 md:mt-0">أهلًا بيك</h1>
        <p className="text-gold-300/80 mt-1">سجّل دخولك عشان تكمل شغلك.</p>

        <form action={action} className="mt-8 grid gap-4 max-w-sm">
          <label className="grid gap-1 text-gold-100">
            الإيميل
            <input name="email" type="email" required autoComplete="username" dir="ltr"
              className="rounded-md bg-cream text-brown-900 px-3 py-2.5 text-left" />
          </label>
          <label className="grid gap-1 text-gold-100">
            كلمة السر
            <input name="password" type="password" required autoComplete="current-password" dir="ltr"
              className="rounded-md bg-cream text-brown-900 px-3 py-2.5 text-left" />
          </label>
          {state.error && <p role="alert" className="text-sm text-[#f0b4a8]">{state.error}</p>}
          <button disabled={pending}
            className="rounded-md bg-gold-500 text-brown-900 font-semibold py-2.5 hover:bg-gold-300 disabled:opacity-60">
            {pending ? "ثانية واحدة..." : "دخول"}
          </button>
        </form>
      </section>
    </main>
  );
}
