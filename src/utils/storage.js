export const STORAGE_KEYS = {
  shopName: "qora-daftar-shop-name",
  adminCredentials: "qora-daftar-admin-creds",
  customerAccounts: "qora-daftar-customer-accounts",
  authUser: "qora-daftar-auth-user",
  customers: "qora-daftar-customers",
  messages: "qora-daftar-direct-chats",
  adminChat: "qora-daftar-admin-chat",
  userProfile: "qora-daftar-user-profile",
};

export function readTextStorage(key, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch (error) {
    console.error(`Saqlangan "${key}" qiymatini o‘qib bo‘lmadi:`, error);
    return fallback;
  }
}

export function readJsonStorage(key, fallback = null) {
  const raw = readTextStorage(key, null);
  if (raw === null) return fallback;

  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error(`Saqlangan "${key}" JSON formati noto‘g‘ri:`, error);
    return fallback;
  }
}

export function writeTextStorage(key, value) {
  try {
    localStorage.setItem(key, String(value));
    return true;
  } catch (error) {
    console.error(`"${key}" qiymatini saqlab bo‘lmadi:`, error);
    return false;
  }
}

export function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`"${key}" ma’lumotlarini saqlab bo‘lmadi:`, error);
    return false;
  }
}

export function removeStorageItem(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (error) {
    console.error(`"${key}" qiymatini o‘chirib bo‘lmadi:`, error);
    return false;
  }
}
