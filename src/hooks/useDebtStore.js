import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useReducer,
} from "react";

import { api, STORAGE_KEYS } from "../utils/storage.js";
import {
  getCustomerDebtSummaries,
  normalizeDebtRecord,
} from "../utils/debtUtils.js";
import { mergeAccountsIntoCustomers } from "../utils/customerUtils.js";
import { logError } from "../utils/logger.js";

const DebtStoreContext = createContext(null);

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

export function debtStoreReducer(state, action) {
  switch (action.type) {
    case "hydrate":
      return { customers: action.customers, ready: true, error: "" };
    case "loadError":
      return { ...state, ready: true, error: action.error };
    case "setCustomers": {
      const nextCustomers =
        typeof action.customers === "function"
          ? action.customers(state.customers)
          : action.customers;
      return {
        ...state,
        customers: normalizeCustomerRecords(nextCustomers),
      };
    }
    default:
      return state;
  }
}

export function DebtStoreProvider({ initialCustomers, children }) {
  const [state, dispatch] = useReducer(debtStoreReducer, {
    customers: initialCustomers,
    ready: false,
    error: "",
  });

  useEffect(() => {
    let cancelled = false;
    loadInitialCustomers(initialCustomers)
      .then((loadedCustomers) => {
        if (cancelled) return;
        dispatch({ type: "hydrate", customers: loadedCustomers });
      })
      .catch((error) => {
        logError(error, { area: "debt-store-load" });
        if (!cancelled) {
          dispatch({
            type: "loadError",
            error: error.message || "Qarzlarni yuklab bo‘lmadi",
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [initialCustomers]);

  const setCustomers = useCallback((nextCustomers) => {
    dispatch({ type: "setCustomers", customers: nextCustomers });
  }, []);

  useEffect(() => {
    if (!state.ready || state.error) return;
    api.set(STORAGE_KEYS.customers, state.customers).catch((error) => {
      logError(error, { area: "debt-store-save" });
    });
  }, [state.customers, state.error, state.ready]);

  const value = {
    customers: state.customers,
    setCustomers,
    storeReady: state.ready,
    storeError: state.error,
  };

  return createElement(DebtStoreContext.Provider, { value }, children);
}

export default function useDebtStore() {
  const store = useContext(DebtStoreContext);
  if (!store) {
    throw new Error("useDebtStore DebtStoreProvider ichida ishlatilishi kerak");
  }

  return store;
}
