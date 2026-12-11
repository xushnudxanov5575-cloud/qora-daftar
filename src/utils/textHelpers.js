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

export function encodeSecret(secret = "") {
  const raw = String(secret ?? "");
  try {
    const bytes = new TextEncoder().encode(raw);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 1) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  } catch {
    return raw;
  }
}

export function decodeSecret(encoded = "") {
  const raw = String(encoded ?? "");
  if (!raw) return "";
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

export function verifySecret(inputSecret = "", storedSecret = "") {
  const plainInput = String(inputSecret ?? "").trim();
  const stored = String(storedSecret ?? "").trim();
  if (!plainInput || !stored) return false;

  const encodedInput = encodeSecret(plainInput);
  return (
    stored === encodedInput ||
    stored === plainInput ||
    decodeSecret(stored) === plainInput
  );
}