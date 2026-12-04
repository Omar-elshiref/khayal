import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/services/auth.service";
import { listUsers } from "@/services/user.service";
import { can } from "@/lib/rbac";
import { ROLE_LABEL } from "@/lib/nav";

export const dynamic = "force-dynamic";

type Row = { id: string; name: string; email: string; role: keyof typeof ROLE_LABEL; active: boolean };

export default async function UsersPage() {
  const me = await getCurrentUser();
  if (!me || !can(me as any, "user:manage")) redirect("/dashboard");
  const users: Row[] = await listUsers();
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl">المستخدمين</h1>
        <Link href="/users/new" className="rounded-md bg-brown-900 text-gold-500 px-4 py-2 hover:bg-brown-800">إضافة مستخدم</Link>
      </div>
      <div className="mt-6 overflow-x-auto rounded-lg border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <table className="w-full text-right">
          <thead><tr className="border-b" style={{ borderColor: "var(--line)" }}>
            <th className="p-3 font-medium">الاسم</th><th className="p-3 font-medium">الإيميل</th>
            <th className="p-3 font-medium">الدور</th><th className="p-3 font-medium">الحالة</th><th />
          </tr></thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id} className="border-b last:border-0" style={{ borderColor: "var(--line)" }}>
                <td className="p-3">{u.name}</td>
                <td className="p-3" dir="ltr">{u.email}</td>
                <td className="p-3">{ROLE_LABEL[u.role]}</td>
                <td className="p-3">{u.active ? "شغال" : "معطّل"}</td>
                <td className="p-3"><Link href={`/users/${u.id}`} className="underline">تعديل</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
