# Qora Daftar

Mijozlar, qarzlar, to‘lovlar va mijoz shaxsiy kabinetini boshqarish uchun React + Vite ilovasi.

## Ishga tushirish

```bash
npm install
npm run dev
```

## Qurilmalar orasida sinxronlash

Qurilmalararo sinxronlash hozircha sozlanmagan. Ilovaning hozirgi kirish va
ma’lumot saqlash mexanizmi brauzer xotirasidan foydalanadi. Bulutli saqlashni
yoqishdan oldin backend autentifikatsiyasi va foydalanuvchi ruxsatlarini
xavfsiz sozlash talab qilinadi.

## Tekshirish

```bash
npm test
npm run lint
npm run build
```

## Hosting xavfsizligi

`vercel.json` va `netlify.toml` SPA yo‘naltirish hamda CSP, `X-Frame-Options`,
`X-Content-Type-Options`, `Referrer-Policy` va `Permissions-Policy`
sarlavhalarini sozlaydi. Supabase standart `*.supabase.co` domeni
`connect-src`-д зөвшөөрөгдсөн. Өөр Supabase домэйн ашиглавал CSP-ийн
`connect-src` утгыг тухайн домэйнд тохируулж шинэчилнэ.

## Asosiy imkoniyatlar

- Mijozlar va qarzdorlar ro‘yxatini boshqarish
- Har bir qarz uchun qisman/to‘liq to‘lov, to‘lovlar tarixi va qaytarish muddati
- Faol va muddati o‘tgan qarzlar statistikasi, lotin/kirill qidiruvi va filtrlar
- Mijoz kabinetida qarz tafsiloti, tasdiq va izoh
- Qarz yoki mijoz bo‘yicha chop etiladigan chek/ma’lumotnoma
- Mijoz shaxsiy kabineti va chat
- Filtrlangan ro‘yxat uchun Excel eksport, to‘liq JSON zaxira va tiklash
- Mobil, planshet va desktop uchun moslashuvchan interfeys

Qarz va to‘lov ma’lumotlari mijoz yozuvidagi `history` ichida saqlanadi.
Avvalgi formatdagi qarz/to‘lov yozuvlari ham yuklanganda ishlayveradi; bog‘lanmagan
eski to‘lovlar avvalgi qarzlar bo‘yicha FIFO tartibida hisoblanadi.

## Saqlash va tuzilma

Brauzerdagi mavjud `qora-daftar-*` localStorage kalitlari saqlanadi; ilova
ularni bitta yangi kalitga ko‘chirmaydi. Mijoz qarz yozuvlari
`src/hooks/useDebtStore.js` orqali yuklanadi va eski qarz yozuvlari
`normalizeDebtRecord` yordamida moslashtiriladi. Storage adapteri
`src/utils/storage.js`da, sana va pul formatlash yordamchilari
`src/utils/formatters.js`da joylashgan.

Statistika, qarzdorlar jadvali va tezkor qarz formasi alohida komponentlarda.
Mijoz profili esa to‘lov, tarix va chek dialoglarini, mijoz kabineti izoh/tasdiq
dialogini qayta foydalaniladigan komponentlardan ko‘rsatadi.
