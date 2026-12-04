import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) throw new Error("حط SEED_ADMIN_EMAIL و SEED_ADMIN_PASSWORD في .env");
  if (password.length < 10 || password === "change-me-immediately")
    throw new Error("كلمة السر ضعيفة: استخدم 10 حروف على الأقل وغيّر القيمة الافتراضية");

  const exists = await db.user.findUnique({ where: { email } });
  if (exists) { console.log("الأدمن موجود بالفعل، ما اتغيرش حاجة."); return; }

  await db.user.create({
    data: { name: "مدير النظام", email, role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) },
  });
  console.log(`تم إنشاء الأدمن: ${email}`);
}

main().finally(() => db.$disconnect());
