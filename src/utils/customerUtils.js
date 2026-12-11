import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "./textHelpers.js";

export function mergeAccountsIntoCustomers(baseCustomers, accounts) {
  const result = Array.isArray(baseCustomers) ? [...baseCustomers] : [];

  (accounts || []).forEach((account) => {
    const accountPhone = extractUzLocalDigits(account.phone);
    if (!accountPhone) return;

    const existingIndex = result.findIndex(
      (customer) => extractUzLocalDigits(customer.phone) === accountPhone
    );

    if (existingIndex === -1) {
      result.unshift({
        id: account.id || Date.now() + Math.random(),
        name: account.name || "Yangi mijoz",
        phone: formatUzPhoneInput(account.phone) || account.phone,
        debt: 0,
        history: [],
      });
    } else if (account.name && !result[existingIndex].name) {
      result[existingIndex] = {
        ...result[existingIndex],
        name: account.name,
      };
    }
  });

  return result;
}
