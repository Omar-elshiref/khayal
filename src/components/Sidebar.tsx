import Link from "next/link";
import { can, type UserLike } from "@/lib/rbac";
import { NAV, ROLE_LABEL } from "@/lib/nav";
import { logout } from "@/app/login/actions";

type U = UserLike & { name: string };

function Nav({ user, unread }: { user: U; unread: number }) {
  const items = NAV.filter(i => (!i.permission || can(user, i.permission)) && (!i.anyOf || i.anyOf.some(p => can(user, p))));
  return (
    <nav className="grid gap-1">
      <form action="/search" className="mb-2">
        <input name="q" placeholder="بحث: موبايل، رقم أوردر..." aria-label="بحث" className="w-full rounded-md bg-cream text-brown-900 px-3 py-2 text-sm" />
      </form>
      <Link href="/notifications" className="flex items-center justify-between rounded-md px-3 py-2 text-gold-100 hover:bg-brown-700">
        الإشعارات
        {unread > 0 && <span className="rounded-full bg-gold-500 text-brown-900 text-xs font-semibold px-2 py-0.5" aria-label={`${unread} إشعار غير مقروء`}>{unread > 99 ? "99+" : unread.toLocaleString("ar-EG")}</span>}
      </Link>
      {items.map(i =>
        i.ready ? (
          <Link key={i.href} href={i.href} className="rounded-md px-3 py-2 text-gold-100 hover:bg-brown-700">{i.label}</Link>
        ) : (
          <span key={i.href} className="flex items-center justify-between rounded-md px-3 py-2 text-gold-300/40">
            {i.label}<small>قريبًا</small>
          </span>
        ),
      )}
    </nav>
  );
}

function Footer({ user }: { user: U }) {
  return (
    <div className="border-t border-brown-700 pt-4 mt-4">
      <p className="text-gold-100 font-medium">{user.name}</p>
      <p className="text-gold-300/70 text-sm">{ROLE_LABEL[user.role]}</p>
      <form action={logout} className="mt-3">
        <button className="text-sm text-gold-500 hover:text-gold-300">تسجيل الخروج</button>
      </form>
    </div>
  );
}

export function Sidebar({ user, unread }: { user: U; unread: number }) {
  return (
    <>
      <aside className="hidden md:flex w-64 shrink-0 flex-col bg-brown-900 p-5 min-h-screen sticky top-0">
        <img src="/brand/logo-gold-on-black.jpeg" alt="خيال للديكور" className="w-40 mx-auto mb-6 mix-blend-lighten" />
        <div className="flex-1"><Nav user={user} unread={unread} /></div>
        <Footer user={user} />
      </aside>
      <details className="md:hidden bg-brown-900 p-4 text-gold-100">
        <summary className="cursor-pointer font-display text-xl text-gold-500">خيال للديكور — القائمة{unread > 0 ? ` (${unread.toLocaleString("ar-EG")})` : ""}</summary>
        <div className="mt-4"><Nav user={user} unread={unread} /><Footer user={user} /></div>
      </details>
    </>
  );
}
