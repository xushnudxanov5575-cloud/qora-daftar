export const MAX_AMOUNT = 1_000_000_000_000;

export function parsePositiveAmount(value, maximum = MAX_AMOUNT) {
  const raw = String(value ?? "").replace(/\s/g, "");
  if (!/^\d+$/.test(raw)) return null;
  const amount = Number(raw);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > maximum) {
    return null;
  }
  return amount;
}

export function parsePositiveInteger(value) {
  const raw = String(value ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;
  const integer = Number(raw);
  return Number.isSafeInteger(integer) && integer > 0 ? integer : null;
}
