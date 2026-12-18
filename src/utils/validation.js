import { z } from "zod";
import { formatUzLocalInput, isValidUzPhone } from "./textHelpers.js";

export const MAX_AMOUNT = 1_000_000_000_000;

const AMOUNT_ERROR =
  "Summa musbat butun va 1 trillion so‘mdan oshmagan bo‘lishi kerak";
const PHONE_ERROR = "Telefon raqamini to‘liq kiriting (9 ta raqam)";

function amountSchema(maximum = MAX_AMOUNT) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, AMOUNT_ERROR)
    .transform(Number)
    .refine(
      (amount) =>
        Number.isSafeInteger(amount) && amount > 0 && amount <= maximum,
      AMOUNT_ERROR
    );
}

const positiveIntegerSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Miqdor musbat butun son bo‘lishi kerak")
  .transform(Number)
  .refine(
    (quantity) => Number.isSafeInteger(quantity) && quantity > 0,
    "Miqdor musbat butun son bo‘lishi kerak"
  );

const nameSchema = z
  .string()
  .trim()
  .min(1, "Ism va familiyangizni kiriting");
const phoneSchema = z
  .string()
  .trim()
  .refine(isValidUzPhone, PHONE_ERROR)
  .transform(formatUzLocalInput);

export const customerDetailsSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
});

export const customerRegistrationSchema = customerDetailsSchema.extend({
  password: z
    .string()
    .trim()
    .min(8, "Kamida 8 ta belgidan iborat parol o‘rnating"),
});

export const customerLoginSchema = z.object({
  phone: phoneSchema,
  password: z.string().trim().min(1, "Parolingizni kiriting"),
});

export const adminLoginSchema = z.object({
  login: z.string().trim().min(1, "Admin loginini kiriting"),
  password: z.string().trim().min(1, "Admin parolini kiriting"),
});

const passwordFields = {
  password: z
    .string()
    .trim()
    .min(8, "Yangi parol kamida 8 ta belgidan iborat bo‘lsin"),
  confirmPassword: z.string().trim(),
};

function validatePasswordChange({ password, confirmPassword }, context) {
  if (password === "admin123") {
    context.addIssue({
      code: "custom",
      path: ["password"],
      message: "Standart admin parolidan boshqa parol tanlang",
    });
  }
  if (password !== confirmPassword) {
    context.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "Yangi parollar mos kelmadi",
    });
  }
}

export const passwordChangeSchema = z
  .object(passwordFields)
  .superRefine(validatePasswordChange);

export const adminCredentialsSchema = z
  .object({
    ...passwordFields,
    login: z.string().trim().min(1, "Login bo‘sh bo‘lmasligi kerak"),
  })
  .superRefine(validatePasswordChange);

export const customerProfileSchema = customerDetailsSchema.extend({
  password: z
    .string()
    .trim()
    .default("")
    .refine(
      (password) => !password || password.length >= 8,
      "Parol kamida 8 ta belgidan iborat bo‘lishi kerak"
    ),
});

export const debtItemSchema = z.object({
  name: z.string().trim().min(1, "Mahsulot nomini kiriting"),
  quantity: z.preprocess(
    (value) => String(value ?? ""),
    positiveIntegerSchema
  ),
  unitPrice: z.preprocess(
    (value) => String(value ?? "").replace(/\s/g, ""),
    amountSchema()
  ),
});

export function parsePositiveAmount(value, maximum = MAX_AMOUNT) {
  const result = amountSchema(maximum).safeParse(
    String(value ?? "").replace(/\s/g, "")
  );
  return result.success ? result.data : null;
}

export function parsePositiveInteger(value) {
  const result = positiveIntegerSchema.safeParse(String(value ?? ""));
  return result.success ? result.data : null;
}

export function validateDebtAmount(value, currentDebt = 0) {
  const amount = parsePositiveAmount(value);
  if (!amount) {
    return {
      success: false,
      error: `Qarz summasi 1 dan ${MAX_AMOUNT} gacha bo‘lgan butun son bo‘lsin`,
    };
  }
  if (!parsePositiveAmount(Number(currentDebt || 0) + amount)) {
    return {
      success: false,
      error: "Mijozning jami qarzi 1 trillion so‘mdan oshmasligi kerak",
    };
  }
  return { success: true, amount };
}

export function validateDebtItems(items, currentDebt = 0) {
  const result = z.array(debtItemSchema).min(1).safeParse(items);
  if (!result.success) {
    return {
      success: false,
      error:
        result.error.issues[0]?.message ||
        "Har bir mahsulot uchun nom, musbat miqdor va narx kiriting",
    };
  }

  const total = result.data.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
  if (!Number.isSafeInteger(total) || total <= 0 || total > MAX_AMOUNT) {
    return {
      success: false,
      error: "Mahsulotlar jami 1 trillion so‘mdan oshmasligi kerak",
    };
  }
  if (!parsePositiveAmount(Number(currentDebt || 0) + total)) {
    return {
      success: false,
      error: "Mijozning jami qarzi 1 trillion so‘mdan oshmasligi kerak",
    };
  }
  return { success: true, items: result.data, total };
}

export function validatePaymentAmount(value, remainingAmount) {
  const available = Math.max(0, Number(remainingAmount) || 0);
  const schema = z
    .object({ amount: amountSchema() })
    .superRefine(({ amount }, context) => {
      if (amount > available) {
        context.addIssue({
          code: "custom",
          path: ["amount"],
          message: "To‘lov summasi qolgan qarzdan katta bo‘lmasligi kerak",
        });
      }
    });
  const result = schema.safeParse({
    amount: String(value ?? "").replace(/\s/g, ""),
  });

  if (!result.success) {
    return {
      success: false,
      error: result.error.issues[0]?.message || AMOUNT_ERROR,
    };
  }
  return { success: true, amount: result.data.amount };
}
