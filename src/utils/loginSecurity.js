import { supabase } from "../lib/supabase";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;
const ATTEMPT_PREFIX = "qora-daftar-login-attempts:";
const attemptMemory = new Map();

function readAttempts(key) {
  const memoryAttempts = attemptMemory.get(key);
  if (Array.isArray(memoryAttempts) && memoryAttempts.length > 0) {
    return memoryAttempts;
  }
  try {
    const raw = window.localStorage.getItem(`${ATTEMPT_PREFIX}${key}`);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAttempts(key, attempts) {
  attemptMemory.set(key, attempts);
  try {
    window.localStorage.setItem(
      `${ATTEMPT_PREFIX}${key}`,
      JSON.stringify(attempts)
    );
  } catch {
    // Kirish tekshiruvini davom ettirish uchun xotira xatosi bloklamasligi kerak.
  }
}

export function getLoginLockStatus(identity, now = Date.now()) {
  const attempts = readAttempts(String(identity || "unknown")).filter(
    (timestamp) => Number(timestamp) >= now - LOCK_DURATION_MS
  );
  const remainingAttempts = Math.max(0, MAX_FAILED_ATTEMPTS - attempts.length);

  if (attempts.length >= MAX_FAILED_ATTEMPTS) {
    const latest = Math.max(...attempts);
    const retryAfterMs = Math.max(0, latest + LOCK_DURATION_MS - now);
    return {
      locked: retryAfterMs > 0,
      remainingAttempts: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  return { locked: false, remainingAttempts, retryAfterSeconds: 0 };
}

export function recordFailedLogin(identity, now = Date.now()) {
  const key = String(identity || "unknown");
  const recent = readAttempts(key).filter(
    (timestamp) => Number(timestamp) >= now - LOCK_DURATION_MS
  );
  const attempts = [...recent, now].slice(-MAX_FAILED_ATTEMPTS);
  writeAttempts(key, attempts);
  if (supabase) {
    try {
      const request = supabase.rpc("record_failed_login", { p_identity: key });
      if (request && typeof request.catch === "function") {
        request.catch(() => {});
      }
    } catch {
      // Supabase xatosi lokal urinish cheklovini to‘xtatmasligi kerak.
    }
  }
  return getLoginLockStatus(key, now);
}

export function clearFailedLogins(identity) {
  const key = String(identity || "unknown");
  attemptMemory.delete(key);
  try {
    window.localStorage.removeItem(`${ATTEMPT_PREFIX}${key}`);
  } catch {
    // Ixtiyoriy xotira xatosi.
  }
  if (supabase) {
    try {
      const request = supabase.rpc("clear_failed_logins", { p_identity: key });
      if (request && typeof request.catch === "function") {
        request.catch(() => {});
      }
    } catch {
      // Supabase xatosi lokal urinish cheklovini to‘xtatmasligi kerak.
    }
  }
}
