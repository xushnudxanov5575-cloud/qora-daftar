import { logError } from "./logger.js";

export function normalizeText(value = "") {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function extractUzLocalDigits(value = "") {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("998") && digits.length > 9) {
    return digits.slice(3, 12);
  }
  return digits.slice(0, 9);
}

export function normalizeUzPhoneDigits(value = "") {
  const digits = String(value || "").replace(/\D/g, "");

  if (digits.startsWith("998")) {
    return digits.length === 12 ? digits.slice(3) : "";
  }

  return digits.length === 9 ? digits : "";
}

export function hasDuplicateUzPhone(customers = [], phone = "", excludedId) {
  const phoneDigits = normalizeUzPhoneDigits(phone);
  if (!phoneDigits) return false;

  return customers.some(
    (customer) =>
      String(customer.id) !== String(excludedId) &&
      normalizeUzPhoneDigits(customer.phone) === phoneDigits
  );
}

export function formatUzLocalInput(value = "") {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("998")) digits = digits.slice(3);
  digits = digits.slice(0, 9);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  if (digits.length <= 7) {
    return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
}

export const formatUzPhoneInput = formatUzLocalInput;

export function isValidUzPhone(value = "") {
  return Boolean(normalizeUzPhoneDigits(value));
}

const SECRET_HASH_PREFIX = "pbkdf2-sha256";
const SECRET_HASH_ITERATIONS = 310_000;
export const LEGACY_DEFAULT_ADMIN_SECRET = "YWRtaW4xMjM=";

function encodeBytes(bytes) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function decodeBytes(encoded) {
  const binary = atob(encoded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export async function encodeSecret(secret = "") {
  if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) {
    throw new Error("Parolni xavfsiz xeshlash uchun Web Crypto API talab qilinadi");
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const inputKey = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(secret ?? "")),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await globalThis.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations: SECRET_HASH_ITERATIONS,
    },
    inputKey,
    256
  );

  return [
    SECRET_HASH_PREFIX,
    SECRET_HASH_ITERATIONS,
    encodeBytes(salt),
    encodeBytes(new Uint8Array(derivedBits)),
  ].join("$");
}

export function isHashedSecret(secret = "") {
  return String(secret).startsWith(`${SECRET_HASH_PREFIX}$`);
}

export function decodeSecret(encoded = "") {
  const raw = String(encoded ?? "");
  if (!raw || isHashedSecret(raw)) return "";
  try {
    const binary = atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return raw;
  }
}

export async function verifySecret(inputSecret = "", storedSecret = "") {
  const plainInput = String(inputSecret ?? "").trim();
  const stored = String(storedSecret ?? "").trim();
  if (!plainInput || !stored) return false;

  if (isHashedSecret(stored)) {
    const [, iterationsText, saltText, hashText] = stored.split("$");
    const iterations = Number(iterationsText);
    if (
      !Number.isInteger(iterations) ||
      iterations < 100_000 ||
      iterations > 1_000_000 ||
      !saltText ||
      !hashText
    ) {
      return false;
    }

    try {
      const inputKey = await globalThis.crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(plainInput),
        "PBKDF2",
        false,
        ["deriveBits"]
      );
      const expected = decodeBytes(hashText);
      const salt = decodeBytes(saltText);
      if (salt.length !== 16 || expected.length !== 32) return false;
      const actual = new Uint8Array(
        await globalThis.crypto.subtle.deriveBits(
          {
            name: "PBKDF2",
            hash: "SHA-256",
            salt,
            iterations,
          },
          inputKey,
          expected.length * 8
        )
      );
      if (actual.length !== expected.length) return false;
      let difference = 0;
      for (let index = 0; index < actual.length; index += 1) {
        difference |= actual[index] ^ expected[index];
      }
      return difference === 0;
    } catch (error) {
      logError(error, { area: "password-hash-verify" });
      return false;
    }
  }

  return stored === plainInput || decodeSecret(stored) === plainInput;
}