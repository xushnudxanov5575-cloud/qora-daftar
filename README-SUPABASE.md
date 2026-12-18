# Qora Daftar — Supabase baza va RLS

## Hozirgi holat

`supabase/migrations/001_init.sql` mijoz profillari, qarzlar, to‘lovlar,
mahsulotlar, audit jurnali va sozlamalar uchun sxema hamda RLS siyosatlarini
tayyorlaydi. Mavjud frontend autentifikatsiyasi hali Supabase Auth'ga
ko‘chirilmagan; shu migratsiya yakka o‘zi login oqimini himoyalamaydi.

## 1. Muhit sozlamalari

Loyiha papkasida `.env.local` yarating va Supabase loyiha qiymatlarini kiriting:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
VITE_ADMIN_EMAIL=admin@example.com
```

`service_role` yoki `secret` kalitni frontendga, `.env` fayliga yoki repoga
qo‘ymang. Ular kerak bo‘ladigan server vazifalari faqat Edge Function secrets
orqali sozlanadi.

## 2. Sxema va RLS migratsiyasi

1. Supabase loyihasining zaxira nusxasini oling.
2. `public.debts` yoki `public.debt_items` eski va mos kelmaydigan sxemada
   mavjud bo‘lsa, migratsiya ataylab xato bilan to‘xtaydi. Eski jadvallarni
   arxivlamasdan yoki alohida migratsiya rejasini tuzmasdan davom etmang.
3. Bo‘sh/yangi loyiha uchun `supabase/migrations/001_init.sql` faylini SQL
   Editor'da bajaring. Unda `profiles`, `debts`, `payments`, `debt_items`,
   `audit_log`, `settings`, indekslar, triggerlar, `debts_view` va RLS
   siyosatlari bor.
4. `profiles.role` ro‘li `auth.users` triggeri orqali faqat `customer` bo‘lib
   yaratiladi. Profil faqat Auth telefon raqami tasdiqlangandan keyin ochiladi.
   Mijoz boshqa birovning telefoni bilan profil qo‘sha olmaydi yoki o‘z rolini
   o‘zgartira olmaydi.
5. Birinchi admin Auth’da yaratilgach, uning UUID'сini olib, SQL Editor'da
   quyidagini bajaring:

```sql
update public.profiles
set role = 'admin'
where id = 'AUTH_USER_UUID';
```

Rolni oddiy authenticated foydalanuvchi o‘zgartira olmaydi. Adminning to‘liq
qarz tahriri `admin_update_debt` RPC orqali, mijoz tasdig‘i va izohi esa
`update_debt_customer_feedback` RPC orqali bajariladi. Qoldiq qarz `payments`
yig‘indisidan `debts_view` ichida hisoblanadi; ortiqcha to‘lovni trigger rad
etadi.

## 3. RLS izolyatsiya testi

`supabase/tests/rls_customer_isolation.sql` SQL Editor'da admin sifatida
ishga tushiriladigan tranzaksion sinovdir. U ikki test Auth foydalanuvchisini,
qarz/to‘lov yozuvlarini va audit yozuvini yaratib, mijoz A boshqa mijoz B ning
profilini, qarzini yoki to‘lovini ko‘rmasligini tekshiradi. Shuningdek, mijoz
tasdiq/izohni faqat o‘z qarziga yozishi, profil/rolni soxtalashtira olmasligi
va audit jurnalini o‘qiy olmasligini sinaydi. Oxirida `ROLLBACK` barcha test
yozuvlarini bekor qiladi.

Skript ichidagi `+998 90 000 00 01` va `+998 90 000 00 02` telefonlari
loyihada ishlatilmagan bo‘lishi kerak; band bo‘lsa, test faylida boshqa ikkita
raqam bilan almashtiring. Test xatosiz tugasa, RLS shartlari bajarilgan
hisoblanadi.

## 4. Auth provayderi

Supabase Dashboard → Authentication → Providers bo‘limida Phone provayderini
sozlang. Ishlab chiqarishda telefon raqami tasdig‘ini o‘chirmang; profil va
RLS uchun tasdiqlangan Auth telefon raqami talab qilinadi. SMS provayder va
tasdiqlash sozlamalarini Dashboard'da to‘ldiring.

Frontend login/ro‘yxatdan o‘tish oqimi, eski mijoz parolini qayta o‘rnatish
hamda IndexedDB ma’lumotlarini bulutga ko‘chirish keyingi bosqichda bajariladi.
Ular tayyor bo‘lmaguncha yangi RLS sxemasini mavjud frontend bilan to‘liq
ulangan deb hisoblamang.

## 5. Ishga tushirish

```bash
npm install
npm run dev
```

`.env.local` o‘zgarganda Vite serverini qayta ishga tushiring.
