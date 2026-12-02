const cyrillicToLatinMap = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j",
  з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o",
  п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts",
  ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "i", ь: "", э: "e", ю: "yu",
  я: "ya",
  ў: "o", ғ: "g", қ: "q", ҳ: "h",
};

export function normalizeText(text = "") {
  const lower = String(text)
    .toLowerCase()
    .replace(/[’ʻ`']/g, "")
    .trim();

  let converted = "";
  for (const ch of lower) {
    converted +=
      cyrillicToLatinMap[ch] !== undefined ? cyrillicToLatinMap[ch] : ch;
  }

  return converted.replace(/\s+/g, " ").trim();
}

export function onlyDigits(phone = "") {
  return String(phone).replace(/\D/g, "");
}

export function extractUzLocalDigits(phone = "") {
  const digits = onlyDigits(phone);
  if (digits.startsWith("998") && digits.length >= 12) {
    return digits.slice(3, 12);
  }
  if (digits.length > 9) {
    return digits.slice(-9);
  }
  return digits;
}

export function formatUzLocalInput(rawValue = "") {
  const local = extractUzLocalDigits(rawValue);
  if (!local) return "";

  const p1 = local.slice(0, 2);
  const p2 = local.slice(2, 5);
  const p3 = local.slice(5, 7);
  const p4 = local.slice(7, 9);

  return [p1, p2, p3, p4].filter(Boolean).join(" ");
}

export function formatUzPhoneInput(rawValue = "") {
  const formattedLocal = formatUzLocalInput(rawValue);
  if (!formattedLocal) return "";
  return `+998 ${formattedLocal}`;
}

export function isValidUzPhone(phone = "") {
  return extractUzLocalDigits(phone).length === 9;
}

// Parolni saqlash uchun yengil kodlash (btoa)
export function encodeSecret(secret = "") {
  try {
    return btoa(unescape(encodeURIComponent(String(secret).trim())));
  } catch {
    return String(secret).trim();
  }
}

export function verifySecret(inputSecret = "", storedValue = "") {
  const cleanInput = String(inputSecret).trim();
  if (!storedValue) return true;
  if (storedValue === cleanInput) return true;
  return storedValue === encodeSecret(cleanInput);
}