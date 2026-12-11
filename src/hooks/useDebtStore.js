import { useCallback, useEffect, useState } from "react";

import { api } from "../services/api.js";
import { getCustomerDebtSummaries, normalizeDebtRecord } from "../utils/debtUtils";
import { mergeAccountsIntoCustomers } from "../utils/customerUtils";
import { STORAGE_KEYS } from "../utils/storage";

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

async function loadInitialCustomers(initialCustomers) {
  await api.migrateLegacyStorage();
  const [savedCustomers, savedAccounts] = await Promise.all([
    api.get(STORAGE_KEYS.customers),
    api.get(STORAGE_KEYS.customerAccounts),
  ]);
  const baseCustomers = Array.isArray(savedCustomers)
    ? savedCustomers
    : initialCustomers;

  return normalizeCustomerRecords(
    mergeAccountsIntoCustomers(baseCustomers, Array.isArray(savedAccounts) ? savedAccounts : [])
  );
}

export default function useDebtStore({ initialCustomers }) {
  const [customersState, setCustomersState] = useState(initialCustomers);
  const [storeReady, setStoreReady] = useState(false);
  const [storeError, setStoreError] = useState("");

  useEffect(() => {
    let cancelled = false;
    loadInitialCustomers(initialCustomers)
      .then((loadedCustomers) => {
        if (cancelled) return;
        setCustomersState(loadedCustomers);
        setStoreReady(true);
      })
      .catch((error) => {
        console.error("Qarzlar IndexedDB’dan yuklanmadi:", error);
        if (!cancelled) {
          setStoreError(error.message || "Qarzlarni yuklab bo‘lmadi");
          setStoreReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialCustomers]);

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
    if (!storeReady || storeError) return;
    api.set(STORAGE_KEYS.customers, customersState).catch((error) => {
      console.error("Qarzlarni IndexedDB’da saqlab bo‘lmadi:", error);
    });
  }, [customersState, storeError, storeReady]);

  return { customers: customersState, setCustomers, storeReady, storeError };
}
