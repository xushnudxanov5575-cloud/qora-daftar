import { getCustomerDebtSummaries } from "./debtUtils.js";
import { normalizeUzPhoneDigits } from "./textHelpers.js";
import { MAX_AMOUNT } from "./validation.js";

function parseAmount(value) {
  if (value == null || String(value).trim() === "") return 0;
  const text =
    typeof value === "number"
      ? value
      : String(value).replace(/[\s,']/g, "");
  const raw = typeof text === "number" ? text : /^\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isSafeInteger(raw) || raw < 0 || raw > MAX_AMOUNT) {
    throw new Error("Excel faylidagi summa yaroqsiz yoki 1 trilliondan katta");
  }
  return raw;
}

function parseItems(value) {
  if (!value) return [];
  let items;
  try {
    items = Array.isArray(value) ? value : JSON.parse(String(value));
  } catch {
    throw new Error("Excel faylidagi mahsulotlar ro‘yxati noto‘g‘ri");
  }
  if (!Array.isArray(items)) {
    throw new Error("Excel faylidagi mahsulotlar ro‘yxati noto‘g‘ri");
  }
  return items.map((item) => {
    const quantity = Number(item?.quantity);
    const unitPrice = parseAmount(item?.unitPrice);
    const total = parseAmount(item?.total);
    if (
      typeof item?.name !== "string" ||
      !item.name.trim() ||
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      unitPrice <= 0 ||
      !Number.isSafeInteger(quantity * unitPrice) ||
      quantity * unitPrice > MAX_AMOUNT ||
      total !== quantity * unitPrice
    ) {
      throw new Error("Excel faylidagi mahsulot qatori yaroqsiz");
    }
    return {
      name: item.name.trim(),
      quantity,
      unitPrice,
      total,
    };
  });
}

function makeCustomer(name, phone, currentDebt = 0) {
  return {
    id: Date.now() + Math.random(),
    name,
    phone,
    debt: currentDebt,
    history: [],
  };
}

export function parseDebtExcelRows(summaryRows = [], historyRows = [], existingCustomers = []) {
  const existingPhones = new Set(
    existingCustomers
      .map((customer) => normalizeUzPhoneDigits(customer.phone))
      .filter(Boolean)
  );
  const customersByPhone = new Map();
  const duplicatePhones = new Set();
  let duplicateRows = 0;
  let invalidRows = 0;

  for (const row of summaryRows) {
    const name = String(row["Qarzdor ismi"] || "").trim();
    const phone = String(row["Telefon raqami"] || "").trim();
    const phoneDigits = normalizeUzPhoneDigits(phone);
    if (!name || !phoneDigits) {
      invalidRows += 1;
      continue;
    }
    if (existingPhones.has(phoneDigits)) {
      duplicatePhones.add(phoneDigits);
      continue;
    }
    if (customersByPhone.has(phoneDigits)) {
      duplicateRows += 1;
      continue;
    }
    const currentDebt = parseAmount(
      row["Qolgan qarz (so‘m)"] ?? row["Qolgan qarz (so'm)"]
    );
    customersByPhone.set(
      phoneDigits,
      makeCustomer(name, phone, currentDebt)
    );
  }

  for (const row of historyRows) {
    const name = String(row["Qarzdor ismi"] || "").trim();
    const phone = String(row["Telefon raqami"] || "").trim();
    if (!name && !phone && !row["Summa (so‘m)"] && !row["Summa (so'm)"]) {
      continue;
    }
    const phoneDigits = normalizeUzPhoneDigits(phone);
    if (!phoneDigits || duplicatePhones.has(phoneDigits)) {
      if (!phoneDigits) invalidRows += 1;
      continue;
    }
    if (existingPhones.has(phoneDigits)) {
      duplicatePhones.add(phoneDigits);
      continue;
    }

    let customer = customersByPhone.get(phoneDigits);
    if (!customer) {
      if (!name) {
        invalidRows += 1;
        continue;
      }
      customer = makeCustomer(name, phone);
      customersByPhone.set(phoneDigits, customer);
    }

    const transactionType = String(row["Turi"] || "").trim();
    const isPayment = /to['‘’]?lov|payment/i.test(transactionType);
    const isDebt = /qarz|debt/i.test(transactionType);
    if (!isPayment && !isDebt) {
      throw new Error("Excel faylidagi amal turi aniqlanmadi");
    }
    const amount = parseAmount(row["Summa (so‘m)"] ?? row["Summa (so'm)"]);
    if (amount <= 0) {
      throw new Error("Excel faylidagi qarz va to‘lov summalari musbat bo‘lishi kerak");
    }
    const id = row["Yozuv ID"] || Date.now() + Math.random();
    const historyEntry = {
      id,
      type: isPayment ? "payment" : "debt",
      title: String(row["Tavsif / Mahsulot"] || (isPayment ? "To‘lov" : "Qarz")),
      amount,
      date: String(row["Sana"] || ""),
    };

    if (isPayment) {
      const debtId = row["Qarz yozuvi ID"];
      if (debtId !== undefined && debtId !== "") historyEntry.debtId = debtId;
      historyEntry.note = String(row["Izoh"] || "");
    } else {
      const originalAmount = parseAmount(
        row["Boshlang‘ich summa"] ??
          row["Boshlang'ich summa"] ??
          amount
      );
      historyEntry.amount = originalAmount || amount;
      historyEntry.originalAmount = originalAmount || amount;
      historyEntry.paidAmount = parseAmount(
        row["To‘langan summa"] ?? row["To'langan summa"]
      );
      historyEntry.remainingAmount = parseAmount(
        row["Qoldiq"] ?? Math.max(0, historyEntry.originalAmount - historyEntry.paidAmount)
      );
      historyEntry.status = historyEntry.remainingAmount > 0 ? "active" : "paid";
      historyEntry.quantity = parseAmount(row["Miqdor"]) || null;
      historyEntry.dueDate = String(row["Qaytarish sanasi"] || "") || null;
      historyEntry.note = String(row["Izoh"] || "");
      historyEntry.items = parseItems(row["Mahsulotlar"]);
    }

    customer.history.push(historyEntry);
  }

  const importedCustomers = [...customersByPhone.values()];
  importedCustomers.forEach((customer) => {
    const debtRecords = customer.history.filter((entry) => entry.type === "debt");
    if (debtRecords.length === 0 && customer.debt > 0) {
      customer.history.push({
        id: Date.now() + Math.random(),
        type: "debt",
        title: "Excel import qoldig‘i",
        amount: customer.debt,
        originalAmount: customer.debt,
        paidAmount: 0,
        remainingAmount: customer.debt,
        status: "active",
        date: "",
      });
    } else if (customer.debt <= 0) {
      customer.debt = getCustomerDebtSummaries(customer).reduce(
        (sum, debt) => sum + debt.remainingAmount,
        0
      );
    }
    if (customer.debt > MAX_AMOUNT) {
      throw new Error("Mijozning import qilinadigan qarzi 1 trilliondan oshdi");
    }
  });

  return {
    customers: importedCustomers,
    duplicateCount: duplicatePhones.size + duplicateRows,
    invalidRows,
  };
}
