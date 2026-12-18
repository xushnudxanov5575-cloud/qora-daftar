const MAX_LOG_EVENTS = 50;
let logEvents = [];
let externalErrorReporter = null;

export function configureErrorReporter(reporter) {
  externalErrorReporter =
    typeof reporter === "function" ? reporter : null;
}

export function getLoggedErrors() {
  return logEvents.map((event) => ({ ...event, context: { ...event.context } }));
}

export function clearLoggedErrors() {
  logEvents = [];
}

export function logError(error, context = {}) {
  const normalizedError =
    error instanceof Error
      ? { name: error.name, message: error.message }
      : { name: "Error", message: String(error ?? "Noma’lum xatolik") };
  const event = {
    timestamp: new Date().toISOString(),
    ...normalizedError,
    context,
  };

  logEvents = [...logEvents, event].slice(-MAX_LOG_EVENTS);
  console.error("[Qora Daftar]", event);

  if (externalErrorReporter) {
    try {
      externalErrorReporter(error, context);
    } catch (reporterError) {
      console.error("[Qora Daftar] xatolik reporterini bajarib bo‘lmadi", reporterError);
    }
  }

  return event;
}
