import assert from "node:assert/strict";
import test from "node:test";
import { debtStoreReducer } from "./useDebtStore.js";

test("debt store applies functional updates and normalizes payment history", () => {
  const state = {
    customers: [
      {
        id: "customer-1",
        debt: 100,
        history: [
          {
            id: "debt-1",
            type: "debt",
            amount: 100,
            date: "2026-12-01",
          },
        ],
      },
    ],
    ready: true,
    error: "",
  };

  const next = debtStoreReducer(state, {
    type: "setCustomers",
    customers: (customers) =>
      customers.map((customer) => ({
        ...customer,
        debt: 40,
        history: [
          {
            id: "payment-1",
            type: "payment",
            amount: 60,
            debtId: "debt-1",
            date: "2026-12-11",
          },
          ...customer.history,
        ],
      })),
  });

  assert.equal(next.customers[0].debt, 40);
  assert.equal(next.customers[0].history[1].paidAmount, 60);
  assert.equal(next.customers[0].history[1].remainingAmount, 40);
  assert.equal(next.customers[0].history[1].payments[0].amount, 60);
  assert.equal(state.customers[0].debt, 100);
});
