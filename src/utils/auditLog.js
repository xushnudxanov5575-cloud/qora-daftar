import { api, STORAGE_KEYS } from "./storage.js";
import { logError } from "./logger.js";

let writeQueue = Promise.resolve();

export function logActivity(action, details = {}, actor = "Admin") {
  writeQueue = writeQueue
    .then(async () => {
      await api.migrateLegacyStorage();
      const current = await api.get(STORAGE_KEYS.auditLog);
      const entry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        action,
        actor: String(actor || "Admin"),
        details,
        createdAt: new Date().toISOString(),
      };
      const entries = Array.isArray(current) ? current : [];
      await api.set(STORAGE_KEYS.auditLog, [entry, ...entries].slice(0, 500));
    })
    .catch((error) => {
      logError(error, { area: "audit-log-write" });
    });
  return writeQueue;
}
