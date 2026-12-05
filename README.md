# خيال للديكور — Khayal Decor Operations System

Next.js (App Router) + TypeScript + Tailwind v4 + PostgreSQL + Prisma. RTL عربي بالكامل.

## القرارات المعتمدة
- سعر المعاينة بيتخصم من إجمالي عرض السعر (لو اتدفع فعلًا) — `inspectionCredit`.
- مفيش تركيب جزئي. لو التركيب ماتمش: تأجيل أو تعذر مع سبب وموعد جديد.
- تعديل عرض السعر بعد موافقة العميل = Admin فقط عبر `OrderAmendment` (سبب + قبل/بعد).
- الضمان 3 شهور من تاريخ التركيب.

## الهوية
ذهبي `#BBAE81` — بني غامق `#30190E` — أبيض `#FFFFFF` (الـ tokens في `src/app/globals.css`). اللوجوهات في `public/brand`.

## التشغيل محليًا
```bash
cp .env.example .env      # عدّل DATABASE_URL و AUTH_SECRET
npm install
npx prisma migrate dev
npm run dev
npm test
```

## سجل العمليات غير القابل للحذف
بعد أول migration شغّل على قاعدة البيانات (باستبدال app_user بمستخدم التطبيق):
```sql
REVOKE UPDATE, DELETE, TRUNCATE ON "Activity" FROM app_user;
```

## النشر
GitHub بيحفظ الكود بس. الموقع نفسه محتاج استضافة تشغّل Next.js (مثلًا Vercel) وقاعدة PostgreSQL (مثلًا Neon أو Supabase)،
وتضيف `DATABASE_URL` و`AUTH_SECRET` في متغيرات البيئة. GitHub Pages لوحده مش هيشغّل النظام ده.

## الحالة
- [x] Schema كامل + قواعد الـ Workflow + RBAC + محرك الحسابات (10 اختبارات ناجحة)
- [x] Auth وتسجيل الدخول + Seed للـ Admin (`npm run db:seed`)
- [x] الـ Layout والـ Sidebar (حسب الصلاحيات) + Dashboard أولي
- [ ] Dashboards لكل دور
- [x] المستخدمين والصلاحيات
- [x] العملاء (بحث، منع تكرار الرقم، سجل تواصل)
- [x] المعاينات (إنشاء، موعد، إسناد، تأكيد، مقاسات، تنفيذ/تأجيل/إلغاء بسبب، سجل حركة)
- [x] كتالوج الأقمشة (سعر بيع وتكلفة منفصلين، تغيير الأسعار في سجل العمليات)
- [x] عروض الأسعار (محرر الستائر، حسابات تلقائية، نسخ، مراجعة الحسابات، قرار العميل، التحويل لأوردر)
- [ ] صور المعاينة (محتاجة تخزين ملفات) → عروض الأسعار → الأوردرات → المشتريات → التركيب → التحصيل → الضمان
- [ ] الطباعة PDF والإشعارات والـ Timeline
