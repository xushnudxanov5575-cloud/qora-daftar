import { logError } from "./logger.js";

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

const DATABASE_NAME = "qora-daftar";
const DATABASE_VERSION = 1;
const STORE_NAME = "app-state";
const MIGRATION_KEY = "__localstorage_migration_v1__";

let databasePromise;
let migrationPromise;

export function readLegacyStorageValue(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    logError(error, { area: "storage-read", key });
    return null;
  }
}

function openDatabase() {
  if (databasePromise) return databasePromise;
  if (!globalThis.indexedDB) {
    return Promise.reject(
      new Error("Ushbu brauzer IndexedDB ma’lumotlar omborini qo‘llamaydi")
    );
  }

  databasePromise = new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => {
      databasePromise = null;
      reject(request.error || new Error("IndexedDB ochilmadi"));
    };
    request.onblocked = () => {
      databasePromise = null;
      reject(new Error("IndexedDB yangilanishi boshqa ochiq oynada bloklandi"));
    };
  });

  return databasePromise;
}

function transactionCompletion(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () =>
      reject(transaction.error || new Error("IndexedDB tranzaksiyasi xatosi"));
    transaction.onabort = () =>
      reject(transaction.error || new Error("IndexedDB tranzaksiyasi bekor qilindi"));
  });
}

export async function getState(key) {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const completed = transactionCompletion(transaction);
  const request = transaction.objectStore(STORE_NAME).get(key);
  const valuePromise = new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error(`"${key}" ma’lumotini o‘qib bo‘lmadi`));
  });
  const [value] = await Promise.all([valuePromise, completed]);
  return value;
}

export async function setState(key, value) {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const completed = transactionCompletion(transaction);
  transaction.objectStore(STORE_NAME).put(value, key);
  await completed;
}

export async function deleteState(key) {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  const completed = transactionCompletion(transaction);
  transaction.objectStore(STORE_NAME).delete(key);
  await completed;
}

async function migrateLegacyValues() {
  const alreadyMigrated = await getState(MIGRATION_KEY);
  if (alreadyMigrated) return;

  for (const [name, key] of Object.entries(STORAGE_KEYS)) {
    if ((await getState(key)) !== undefined) continue;
    const raw = readLegacyStorageValue(key);
    if (raw === null) continue;

    if (name === "shopName") {
      await setState(key, raw);
      continue;
    }

    try {
      await setState(key, JSON.parse(raw));
    } catch (error) {
      logError(error, { area: "storage-migrate", key });
    }
  }

  await setState(MIGRATION_KEY, true);
}

export function migrateLegacyStorage() {
  if (!migrationPromise) {
    migrationPromise = migrateLegacyValues().catch((error) => {
      migrationPromise = null;
      throw error;
    });
  }
  return migrationPromise;
}

export const api = {
  get: getState,
  set: setState,
  delete: deleteState,
  migrateLegacyStorage,
};
