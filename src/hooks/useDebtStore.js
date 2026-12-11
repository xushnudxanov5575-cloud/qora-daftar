import { useCallback, useEffect, useState } from "react";

import { getCustomerDebtSummaries, normalizeDebtRecord } from "../utils/debtUtils";
import { mergeAccountsIntoCustomers } from "../utils/customerUtils";
import { readJsonStorage, STORAGE_KEYS, writeJsonStorage } from "../utils/storage";

export function normalizeCustomerRecords(customers = []) {
  if (!Array.isArray(customers)) return [];

  return customers.map((customer) => {
    if (!Array.isArray(customer?.history)) return customer;

    const summaries = getCustomerDebtSummaries(customer);
    return {
      ...customer,
      history: customer.history.map((record) => {
        if (record?.type !== "debt") return record;
        const summary = summaries.find(
          (item) => String(item.id) === String(record.id)
        );
        return normalizeDebtRecord(record, summary);
      }),
    };
  });
}

function loadInitialCustomers(initialCustomers, customerAccounts) {
  const savedCustomers = readJsonStorage(STORAGE_KEYS.customers, null);
  const savedAccounts = readJsonStorage(
    STORAGE_KEYS.customerAccounts,
    customerAccounts
  );
  const baseCustomers = Array.isArray(savedCustomers)
    ? savedCustomers
    : initialCustomers;

  return normalizeCustomerRecords(
    mergeAccountsIntoCustomers(
      baseCustomers,
      Array.isArray(savedAccounts) ? savedAccounts : customerAccounts
    )
  );
}

export default function useDebtStore({ initialCustomers, customerAccounts }) {
  const [customersState, setCustomersState] = useState(() =>
    loadInitialCustomers(initialCustomers, customerAccounts)
  );

  const setCustomers = useCallback((nextCustomers) => {
    setCustomersState((previousCustomers) => {
      const next =
        typeof nextCustomers === "function"
          ? nextCustomers(previousCustomers)
          : nextCustomers;
      return normalizeCustomerRecords(next);
    });
  }, []);

  useEffect(() => {
    writeJsonStorage(STORAGE_KEYS.customers, customersState);
  }, [customersState]);

  return { customers: customersState, setCustomers };
}
