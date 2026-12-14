import { getTodayISODate } from "./formatters.js";

const CYRILLIC_TO_LATIN = {
  а: "a",
  б: "b",
  в: "v",
  г: "g",
  ғ: "g'",
  д: "d",
  е: "e",
  ё: "yo",
  ж: "j",
  з: "z",
  и: "i",
  й: "y",
  к: "k",
  қ: "q",
  л: "l",
  м: "m",
  н: "n",
  о: "o",
  п: "p",
  р: "r",
  с: "s",
  т: "t",
  у: "u",
  ф: "f",
  х: "x",
  ҳ: "h",
  ц: "ts",
  ч: "ch",
  ш: "sh",
  щ: "shch",
  ъ: "'",
  ы: "i",
  ь: "",
  э: "e",
  ю: "yu",
  я: "ya",
  ў: "o'",
};

export function normalizeSearchText(value = "") {
  return String(value || "")
    .toLowerCase()
    .replace(/[а-яёғқҳўъь]/g, (letter) => CYRILLIC_TO_LATIN[letter] ?? letter)
    .replace(/[‘’'`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function compareHistoryItems(a, b) {
  if (a.isLegacyBalance !== b.isLegacyBalance) {
    return a.isLegacyBalance ? 1 : -1;
  }
  const dateOrder = String(a.date || "").localeCompare(String(b.date || ""));
  if (dateOrder !== 0) return dateOrder;

  const aId = Number(a.id);
  const bId = Number(b.id);
  if (Number.isFinite(aId) && Number.isFinite(bId)) return aId - bId;
  return String(a.id).localeCompare(String(b.id));
}

export function getCustomerDebtSummaries(customer) {
  const history = Array.isArray(customer?.history) ? customer.history : [];
  const debts = history
    .filter((item) => item?.type === "debt")
    .map((item) => ({
      ...item,
      originalAmount: Math.max(0, Number(item.originalAmount ?? item.amount) || 0),
      paidAmount: 0,
      remainingAmount: Math.max(0, Number(item.originalAmount ?? item.amount) || 0),
      paymentHistory: [],
    }))
    .sort(compareHistoryItems);
  const debtById = new Map(debts.map((debt) => [String(debt.id), debt]));
  const syntheticId = `legacy-balance-${customer?.id ?? "customer"}`;
  let syntheticPaid = 0;
  const syntheticPaymentHistory = [];
  let unallocatedLegacyPayments = 0;
  const unallocatedLegacyPaymentHistory = [];

  history
    .filter((item) => item?.type === "payment")
    .sort(compareHistoryItems)
    .forEach((payment) => {
      let remainingPayment = Math.max(0, Number(payment.amount) || 0);
      if (remainingPayment <= 0) return;

      if (payment.debtId != null) {
        const debt = debtById.get(String(payment.debtId));
        if (debt) {
          const paid = Math.min(debt.remainingAmount, remainingPayment);
          debt.remainingAmount -= paid;
          debt.paidAmount = (debt.paidAmount || 0) + paid;
          if (paid > 0) debt.paymentHistory.push({ ...payment, amount: paid });
        } else if (String(payment.debtId) === syntheticId) {
          syntheticPaid += remainingPayment;
          syntheticPaymentHistory.push(payment);
        }
        return;
      }

      for (const debt of debts) {
        if (remainingPayment <= 0) break;
        const paid = Math.min(debt.remainingAmount, remainingPayment);
        debt.remainingAmount -= paid;
        debt.paidAmount = (debt.paidAmount || 0) + paid;
        if (paid > 0) {
          debt.paymentHistory.push({ ...payment, amount: paid, legacy: true });
        }
        remainingPayment -= paid;
      }
      unallocatedLegacyPayments += remainingPayment;
      if (remainingPayment > 0) {
        unallocatedLegacyPaymentHistory.push({
          ...payment,
          amount: remainingPayment,
          legacy: true,
        });
      }
    });

  const summaries = debts.map((debt) => ({
    ...debt,
    paidAmount: Math.min(debt.originalAmount, Number(debt.paidAmount) || 0),
    remainingAmount: Math.max(0, debt.remainingAmount),
    status: debt.remainingAmount <= 0 ? "paid" : "active",
  }));
  const knownRemaining = summaries.reduce(
    (sum, debt) => sum + debt.remainingAmount,
    0
  );
  const totalRemaining = Math.max(0, Number(customer?.debt) || 0);
  const syntheticRemaining = Math.max(0, totalRemaining - knownRemaining);
  const syntheticOriginal =
    syntheticRemaining + syntheticPaid + unallocatedLegacyPayments;

  if (syntheticOriginal > 0) {
    summaries.push({
      id: syntheticId,
      type: "debt",
      title: "Oldingi qarz qoldig‘i",
      date: "",
      originalAmount: syntheticOriginal,
      paidAmount: syntheticPaid + unallocatedLegacyPayments,
      remainingAmount: syntheticRemaining,
      status: syntheticRemaining <= 0 ? "paid" : "active",
      paymentHistory: [
        ...syntheticPaymentHistory,
        ...unallocatedLegacyPaymentHistory,
      ].sort(compareHistoryItems),
      isLegacyBalance: true,
    });
  }

  return summaries.sort(compareHistoryItems);
}

export function normalizeDebtRecord(record, summary = null) {
  const originalAmount = Math.max(
    0,
    Number(summary?.originalAmount ?? record?.originalAmount ?? record?.amount) || 0
  );
  const payments = Array.isArray(summary?.paymentHistory)
    ? summary.paymentHistory
    : Array.isArray(record?.payments)
      ? record.payments
      : [];
  const paidAmount = Math.min(
    originalAmount,
    Math.max(
      0,
      Number(
        summary?.paidAmount ??
          record?.paidAmount ??
          payments.reduce((total, payment) => total + (Number(payment.amount) || 0), 0)
      ) || 0
    )
  );
  const remainingAmount = Math.max(
    0,
    Number(summary?.remainingAmount ?? record?.remainingAmount ?? originalAmount - paidAmount) ||
      0
  );

  return {
    ...record,
    originalAmount,
    paidAmount,
    remainingAmount,
    status: remainingAmount <= 0 ? "paid" : "active",
    payments,
  };
}

export function isDebtOverdue(debt, today = getTodayISODate()) {
  return (
    Number(debt?.remainingAmount) > 0 &&
    Boolean(debt?.dueDate) &&
    String(debt.dueDate) < today
  );
}

export function getCustomerTotalPaid(customer) {
  return (Array.isArray(customer?.history) ? customer.history : [])
    .filter((item) => item?.type === "payment")
    .reduce((sum, item) => sum + Math.max(0, Number(item.amount) || 0), 0);
}

export function getCustomerDebtTotals(customer) {
  return getCustomerDebtSummaries(customer).reduce(
    (totals, debt) => ({
      totalGiven: totals.totalGiven + Math.max(0, Number(debt.originalAmount) || 0),
      totalPaid: totals.totalPaid + Math.max(0, Number(debt.paidAmount) || 0),
      remaining: totals.remaining + Math.max(0, Number(debt.remainingAmount) || 0),
    }),
    { totalGiven: 0, totalPaid: 0, remaining: 0 }
  );
}
