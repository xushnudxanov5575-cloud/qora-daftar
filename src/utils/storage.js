export const STORAGE_KEYS = {
  shopName: "qora-daftar-shop-name",
  adminCredentials: "qora-daftar-admin-creds",
  customerAccounts: "qora-daftar-customer-accounts",
  authUser: "qora-daftar-auth-user",
  customers: "qora-daftar-customers",
  messages: "qora-daftar-direct-chats",
  adminChat: "qora-daftar-admin-chat",
  userProfile: "qora-daftar-user-profile",
  auditLog: "qora-daftar-audit-log",
  darkMode: "qora-daftar-dark-mode",
};

export function readLegacyStorageValue(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    console.error(`Saqlangan "${key}" qiymatini o‘qib bo‘lmadi:`, error);
    return null;
  }
}
