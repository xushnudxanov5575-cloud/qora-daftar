import assert from "node:assert/strict";
import test from "node:test";
import { parseDebtExcelRows } from "./excelImport.js";

test("imports exported debt and payment rows and skips duplicate phone numbers", () => {
  const result = parseDebtExcelRows(
    [
      {
        "Qarzdor ismi": "Ali Valiyev",
        "Telefon raqami": "90 123 45 67",
        "Qolgan qarz (so‘m)": 700,
      },
    ],
    [
      {
        "Sana": "2026-12-01",
        "Qarzdor ismi": "Ali Valiyev",
        "Telefon raqami": "90 123 45 67",
        "Turi": "Qarz",
        "Tavsif / Mahsulot": "Un",
        "Summa (so‘m)": 1000,
        "Boshlang‘ich summa": 1000,
        "To‘langan summa": 300,
        "Qoldiq": 700,
        "Yozuv ID": "debt-1",
        "Mahsulotlar": '[{"name":"Un","quantity":2,"unitPrice":500,"total":1000}]',
      },
      {
        "Sana": "2026-12-02",
        "Qarzdor ismi": "Ali Valiyev",
        "Telefon raqami": "90 123 45 67",
        "Turi": "To‘lov",
        "Summa (so‘m)": 300,
        "Yozuv ID": "payment-1",
        "Qarz yozuvi ID": "debt-1",
      },
    ],
    [{ id: 2, phone: "+998 91 234 56 78" }]
  );

  assert.equal(result.customers.length, 1);
  assert.equal(result.customers[0].debt, 700);
  assert.equal(result.customers[0].history.length, 2);
  assert.equal(result.customers[0].history[0].items[0].total, 1000);
  assert.equal(result.customers[0].history[1].debtId, "debt-1");

  const duplicates = parseDebtExcelRows(
    [
      {
        "Qarzdor ismi": "Ali Valiyev",
        "Telefon raqami": "+998 90 123 45 67",
        "Qolgan qarz (so‘m)": 700,
      },
    ],
    [],
    [{ id: 1, phone: "90 123 45 67" }]
  );
  assert.equal(duplicates.customers.length, 0);
  assert.equal(duplicates.duplicateCount, 1);
});

test("rejects malformed imported product rows", () => {
  assert.throws(
    () =>
      parseDebtExcelRows(
        [],
        [
          {
            "Qarzdor ismi": "Ali",
            "Telefon raqami": "90 123 45 67",
            "Turi": "Qarz",
            "Summa (so‘m)": 100,
            "Mahsulotlar": '[{"name":"Un","quantity":2,"unitPrice":50,"total":90}]',
          },
        ]
      ),
    /mahsulot qatori yaroqsiz/
  );
});
