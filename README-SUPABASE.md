# Qora Daftar — Supabase ulash

## 1. Muhit o'zgaruvchilari

Loyiha asosiy papkasida `.env.local` yarating (`.env.example` dan nusxa oling) va quyidagilarni to'ldiring:

- `VITE_SUPABASE_URL` — Supabase Project URL
- `VITE_SUPABASE_ANON_KEY` — Publishable key (yoki legacy anon key)
- `VITE_ADMIN_EMAIL` — Supabase Auth'da yaratilgan admin foydalanuvchisining email manzili

`service_role` yoki `secret` kalitni frontend `.env` fayliga hech qachon qo'ymang.

## 2. Supabase Auth sozlamalari

Mijozlar telefon + parol orqali ro'yxatdan o'tadi. Supabase Dashboard → Authentication → Providers → Phone bo'limida Phone provider'ni yoqing. Ushbu versiyada OTP oynasi hali yo'q; shuning uchun test uchun Confirm phone'ni o'chirib qo'yish kerak. Ishlab chiqarishda SMS provayder va OTP tasdiqlashni sozlang.

## 3. Mijoz profili uchun RLS

`supabase/rls-customer-signup.sql` faylidagi SQL'ni Supabase SQL Editor'da bajaring. Bu mijozga faqat o'z `user_id` qiymati bilan profil yaratish/yangilash imkonini beradi.

## 4. Admin hisobini tayyorlash

1. Supabase → Authentication → Users → Add user orqali admin uchun email va kuchli parol yarating.
2. Admin foydalanuvchisining UUID `User ID` qiymatini nusxalang.
3. SQL Editor'da quyidagini bajaring (UUID'ni almashtiring):

```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('ADMIN_AUTH_USER_UUID', 'admin')
ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;
```

4. `.env.local` ichidagi `VITE_ADMIN_EMAIL` ga shu admin emailni yozing.

## 5. Ishga tushirish

```bash
npm install
npm run dev
```

`.env.local` o'zgarganda Vite serverni to'xtatib, qayta ishga tushiring.

## Eslatma

Eski localStorage sinov ma'lumotlari avtomatik ravishda Supabase'ga ko'chirilmaydi. Avvalgi demo mijozlar bazaga kiritilmagan bo'lsa, admin panelida qayta qo'shing. Bu eski raqamli ID'larni UUID bilan aralashtirib yubormaslik uchun ataylab qilingan.
