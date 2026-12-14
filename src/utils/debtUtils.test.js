import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  getCustomerDebtSummaries,
  getCustomerDebtTotals,
  getCustomerTotalPaid,
  isDebtOverdue,
  normalizeDebtRecord,
  normalizeSearchText,
} from "./debtUtils.js";

describe("debt history helpers", () => {
  it("matches Latin and Cyrillic Uzbek search text", () => {
    assert.equal(normalizeSearchText("Ғулом"), "gulom");
    assert.equal(normalizeSearchText("O‘tkir"), "otkir");
    assert.equal(normalizeSearchText("ўткир"), "otkir");
  });

  it("keeps per-debt payments separate and allocates legacy payments", () => {
    const customer = {
      id: 1,
      debt: 100,
      history: [
        { id: 1, type: "debt", amount: 100, date: "2026-01-01" },
        { id: 2, type: "debt", amount: 50, date: "2026-01-02" },
        { id: 3, type: "payment", amount: 20, date: "2026-01-03" },
        { id: 4, type: "payment", amount: 30, debtId: 2, date: "2026-01-04" },
      ],
    };

    const summaries = getCustomerDebtSummaries(customer);
    assert.equal(summaries.find((debt) => debt.id === 1).remainingAmount, 80);
    assert.equal(summaries.find((debt) => debt.id === 2).remainingAmount, 20);
    assert.equal(summaries.find((debt) => debt.id === 2).paymentHistory[0].amount, 30);
    assert.equal(getCustomerTotalPaid(customer), 50);
  });

  it("automatically marks a fully paid debt as paid", () => {
    const [debt] = getCustomerDebtSummaries({
      id: 4,
      debt: 0,
      history: [
        { id: 1, type: "debt", amount: 25, date: "2026-01-01" },
        { id: 2, type: "payment", debtId: 1, amount: 25, date: "2026-01-02" },
      ],
    });

    assert.equal(debt.paidAmount, 25);
    assert.equal(debt.remainingAmount, 0);
    assert.equal(debt.status, "paid");
  });

  it("calculates a customer’s total given, paid, and remaining amounts", () => {
    const totals = getCustomerDebtTotals({
      debt: 70,
      history: [
        { id: 1, type: "debt", amount: 100, date: "2026-01-01" },
        { id: 2, type: "payment", debtId: 1, amount: 30, date: "2026-01-02" },
      ],
    });

    assert.deepEqual(totals, {
      totalGiven: 100,
      totalPaid: 30,
      remaining: 70,
    });

    assert.deepEqual(
      getCustomerDebtTotals({ debt: 80, history: [] }),
      { totalGiven: 80, totalPaid: 0, remaining: 80 }
    );
  });

  it("normalizes legacy debt records using their calculated payment history", () => {
    const debt = normalizeDebtRecord(
      { id: 8, type: "debt", amount: 100 },
      {
        originalAmount: 100,
        paidAmount: 35,
        remainingAmount: 65,
        paymentHistory: [{ id: 9, amount: 35, date: "2026-01-02" }],
      }
    );

    assert.equal(debt.originalAmount, 100);
    assert.equal(debt.paidAmount, 35);
    assert.equal(debt.remainingAmount, 65);
    assert.equal(debt.status, "active");
    assert.equal(debt.payments[0].amount, 35);
  });

  it("tracks old balances with no debt history and detects overdue debts", () => {
    const customer = { id: 2, debt: 80, history: [] };
    const [legacyDebt] = getCustomerDebtSummaries(customer);

    assert.equal(legacyDebt.remainingAmount, 80);
    assert.equal(
      isDebtOverdue({ remainingAmount: 1, dueDate: "2026-01-01" }, "2026-01-02"),
      true
    );
    assert.equal(
      isDebtOverdue({ remainingAmount: 0, dueDate: "2026-01-01" }, "2026-01-02"),
      false
    );
  });

  it("preserves old unlinked payments as a legacy balance history", () => {
    const customer = {
      id: 3,
      debt: 80,
      history: [
        { id: 1, type: "payment", amount: 20, date: "2026-01-02" },
      ],
    };
    const [legacyDebt] = getCustomerDebtSummaries(customer);

    assert.equal(legacyDebt.originalAmount, 100);
    assert.equal(legacyDebt.paidAmount, 20);
    assert.equal(legacyDebt.remainingAmount, 80);
    assert.equal(legacyDebt.paymentHistory[0].amount, 20);
  });
});
