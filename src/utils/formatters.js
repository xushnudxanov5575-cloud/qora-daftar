const uzMoneyFormatter = new Intl.NumberFormat("uz-UZ");

export function formatMoney(amount) {
  return `${uzMoneyFormatter.format(Number(amount) || 0)} so‘m`;
}

export function getTodayISODate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatDate(value, options = {}) {
  if (!value) return "—";
  const input = String(value);
  const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  const date = isoDate
    ? new Date(Number(isoDate[1]), Number(isoDate[2]) - 1, Number(isoDate[3]))
    : new Date(value);

  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("uz-UZ", options);
}
