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

export function formatUzLocalInput(value = "") {
  const digits = extractUzLocalDigits(value);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  if (digits.length <= 7) {
    return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
}

export const formatUzPhoneInput = formatUzLocalInput;

export function isValidUzPhone(value = "") {
  return extractUzLocalDigits(value).length === 9;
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