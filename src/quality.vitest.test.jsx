import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CustomerPortal from "./pages/CustomerPortal.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import DebtTable from "./components/DebtTable.jsx";
import { formatMoney } from "./utils/formatters.js";
import {
  getCustomerDebtTotals,
  normalizeSearchText,
} from "./utils/debtUtils.js";
import {
  formatUzLocalInput,
  isValidUzPhone,
  normalizeUzPhoneDigits,
} from "./utils/textHelpers.js";
import { validatePaymentAmount } from "./utils/validation.js";
import {
  clearLoggedErrors,
  configureErrorReporter,
  getLoggedErrors,
  logError,
} from "./utils/logger.js";
import {
  clearFailedLogins,
  getLoginLockStatus,
  recordFailedLogin,
} from "./utils/loginSecurity.js";
import {
  createInstallmentPlan,
  getTrustRating,
} from "./utils/businessUtils.js";

const sampleCustomers = [
  {
    id: "customer-a",
    name: "Ali Valiyev",
    phone: "+998 90 123 45 67",
    debt: 45_000,
    history: [
      {
        id: "debt-a",
        type: "debt",
        title: "Ali qarzi",
        amount: 50_000,
        date: "2026-12-01",
      },
      {
        id: "payment-a",
        type: "payment",
        debtId: "debt-a",
        amount: 5_000,
        date: "2026-12-02",
      },
    ],
  },
  {
    id: "customer-b",
    name: "Sardor Maxfiy",
    phone: "+998 91 234 56 78",
    debt: 987_654_321,
    history: [
      {
        id: "debt-b",
        type: "debt",
        title: "Faqat Sardorga tegishli",
        amount: 987_654_321,
        date: "2026-12-01",
      },
    ],
  },
];

describe("qarz va to‘lov hisoblari", () => {
  it("berilgan summani qarz yozuvlaridan hisoblaydi", () => {
    expect(getCustomerDebtTotals(sampleCustomers[0]).totalGiven).toBe(50_000);
  });

  it("to‘langan summani alohida hisoblaydi", () => {
    expect(getCustomerDebtTotals(sampleCustomers[0]).totalPaid).toBe(5_000);
  });

  it("qoldiqni berilgan summadan to‘lovlarni ayirib hisoblaydi", () => {
    expect(getCustomerDebtTotals(sampleCustomers[0]).remaining).toBe(45_000);
  });

  it("tarix bo‘lmagan eski mijoz balansini saqlaydi", () => {
    expect(
      getCustomerDebtTotals({ debt: 12_500, history: [] })
    ).toEqual({ totalGiven: 12_500, totalPaid: 0, remaining: 12_500 });
  });

  it("bo‘sh mijoz uchun nol summalarni qaytaradi", () => {
    expect(getCustomerDebtTotals({ debt: 0, history: [] })).toEqual({
      totalGiven: 0,
      totalPaid: 0,
      remaining: 0,
    });
  });
});

describe("qarz jadvali", () => {
  it("muddati bor mijoz qarzini render qiladi", () => {
    const customer = {
      id: "due-customer",
      name: "Muddatli mijoz",
      phone: "90 123 45 67",
      debt: 25_000,
      history: [
        {
          id: "due-debt",
          type: "debt",
          amount: 25_000,
          dueDate: "2026-12-25",
          date: "2026-12-01",
        },
      ],
    };

    render(
      <DebtTable
        customers={[customer]}
        filteredCustomers={[customer]}
        activeDebtorCount={1}
        overdueDebtCount={0}
        filterStatus="all"
        search=""
      />
    );

    expect(screen.getAllByText("2026-12-25").length).toBeGreaterThan(0);
  });
});

describe("to‘lov chegarasi", () => {
  it("qoldiq bilan teng to‘lovni qabul qiladi", () => {
    expect(validatePaymentAmount("45000", 45_000)).toEqual({
      success: true,
      amount: 45_000,
    });
  });

  it("qoldiqdan bir so‘m katta to‘lovni rad etadi", () => {
    expect(validatePaymentAmount("45001", 45_000)).toMatchObject({
      success: false,
      error: "To‘lov summasi qolgan qarzdan katta bo‘lmasligi kerak",
    });
  });

  it("nol to‘lovni rad etadi", () => {
    expect(validatePaymentAmount("0", 45_000).success).toBe(false);
  });

  it("kasr to‘lovni rad etadi", () => {
    expect(validatePaymentAmount("1.5", 45_000).success).toBe(false);
  });

  it("bo‘sh to‘lov qiymatini rad etadi", () => {
    expect(validatePaymentAmount("", 45_000).success).toBe(false);
  });
});

describe("O‘zbekiston telefon raqami", () => {
  it("mahalliy raqamni raqamlar ko‘rinishiga normallashtiradi", () => {
    expect(normalizeUzPhoneDigits("90 123 45 67")).toBe("901234567");
  });

  it("xalqaro prefiksli raqamni mahalliy raqamga tenglashtiradi", () => {
    expect(normalizeUzPhoneDigits("+998 (90) 123-45-67")).toBe("901234567");
  });

  it("mahalliy formatni guruhlab ko‘rsatadi", () => {
    expect(formatUzLocalInput("901234567")).toBe("90 123 45 67");
  });

  it("to‘liq to‘qqiz raqamni haqiqiy deb qabul qiladi", () => {
    expect(isValidUzPhone("93 345 67 89")).toBe(true);
  });

  it("to‘liq bo‘lmagan yoki ortiqcha raqamni rad etadi", () => {
    expect(isValidUzPhone("90 123 45 6")).toBe(false);
    expect(isValidUzPhone("+998 90 123 45 678")).toBe(false);
  });
});

describe("lotin va kirill qidiruvi", () => {
  it("Ғ harfini lotincha g‘ga moslaydi", () => {
    expect(normalizeSearchText("Ғулом")).toBe("gulom");
  });

  it("Ў harfini lotincha o‘ga moslaydi", () => {
    expect(normalizeSearchText("ўткир")).toBe("otkir");
  });

  it("katta-kichik harf farqini yo‘qotadi", () => {
    expect(normalizeSearchText("ALI VALIYEV")).toBe("ali valiyev");
  });

  it("apostrof variantlarini bir xil qidiruvga keltiradi", () => {
    expect(normalizeSearchText("O‘tkir")).toBe(normalizeSearchText("O'tkir"));
  });

  it("ortiqcha bo‘sh joylarni normallashtiradi", () => {
    expect(normalizeSearchText("  Ali   Valiyev  ")).toBe("ali valiyev");
  });
});

describe("mijoz roli bo‘yicha ma’lumot ajratish", () => {
  const renderCustomer = (phone) =>
    render(
      <CustomerPortal
        authUser={{ role: "customer", name: "Mijoz", phone }}
        customers={sampleCustomers}
      />
    );

  it("mijoz o‘z qarz yozuvini ko‘radi", () => {
    renderCustomer("90 123 45 67");
    expect(screen.getAllByText("Ali qarzi").length).toBeGreaterThan(0);
  });

  it("boshqa mijozning ismini ko‘rsatmaydi", () => {
    renderCustomer("90 123 45 67");
    expect(screen.queryByText("Sardor Maxfiy")).not.toBeInTheDocument();
  });

  it("boshqa mijozning qarz summasini ko‘rsatmaydi", () => {
    renderCustomer("90 123 45 67");
    expect(
      screen.queryByText(formatMoney(987_654_321))
    ).not.toBeInTheDocument();
  });

  it("boshqa mijoz telefoniga mos kelmasa qarz tarixini yashiradi", () => {
    renderCustomer("99 999 99 99");
    expect(screen.queryByText("Ali qarzi")).not.toBeInTheDocument();
    expect(screen.queryByText("Faqat Sardorga tegishli")).not.toBeInTheDocument();
  });

  it("mahalliy va xalqaro telefon yozuvlarini bir mijoz deb taniydi", () => {
    renderCustomer("+998 (90) 123-45-67");
    expect(screen.getAllByText("Ali qarzi").length).toBeGreaterThan(0);
    expect(screen.queryByText("Sardor Maxfiy")).not.toBeInTheDocument();
  });
});

describe("biznes to‘lov rejasi", () => {
  it("oylik rejani teng qismlarga ajratadi", () => {
    const plan = createInstallmentPlan({
      totalAmount: 100_000,
      count: 3,
      frequency: "monthly",
      startDate: "2026-01-10",
    });
    expect(plan).toHaveLength(3);
    expect(plan.reduce((sum, item) => sum + item.amount, 0)).toBe(100_000);
    expect(plan.map((item) => item.status)).toEqual(["pending", "pending", "pending"]);
  });

  it("haftalik rejada har bir muddat 7 kundan oshadi", () => {
    const plan = createInstallmentPlan({
      totalAmount: 21_000,
      count: 3,
      frequency: "weekly",
      startDate: "2026-01-01",
    });
    expect(plan.map((item) => item.dueDate)).toEqual([
      "2026-01-08",
      "2026-01-15",
      "2026-01-22",
    ]);
  });

  it("kechikish qoidasi bo‘yicha reytingni aniqlaydi", () => {
    expect(getTrustRating({ overdueCount: 0, overdueDays: 0 })).toBe("Ishonchli");
    expect(getTrustRating({ overdueCount: 1, overdueDays: 2 })).toBe("Diqqat");
    expect(getTrustRating({ overdueCount: 4, overdueDays: 40 })).toBe("Xavfli");
  });
});

describe("kirish urinishlari cheklovi", () => {
  it("beshinchi noto‘g‘ri urinishdan keyin bloklaydi", () => {
    clearFailedLogins("test-admin");
    let status;
    for (let index = 0; index < 5; index += 1) {
      status = recordFailedLogin("test-admin", 1_000_000 + index);
    }
    expect(status.locked).toBe(true);
    expect(status.remainingAttempts).toBe(0);
  });

  it("muvaffaqiyatli kirishda urinishlarni tozalaydi", () => {
    recordFailedLogin("test-customer");
    clearFailedLogins("test-customer");
    expect(getLoginLockStatus("test-customer").locked).toBe(false);
  });

  it("besh daqiqadan keyin blokni avtomatik tugatadi", () => {
    clearFailedLogins("test-expired");
    for (let index = 0; index < 5; index += 1) {
      recordFailedLogin("test-expired", 100_000);
    }
    expect(
      getLoginLockStatus("test-expired", 100_000 + 5 * 60 * 1000 + 1).locked
    ).toBe(false);
  });
});

describe("markazlashgan xatolik jurnali", () => {
  it("xatoni jurnalga qo‘shadi", () => {
    clearLoggedErrors();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    logError(new Error("Test xatosi"), { area: "test" });

    expect(getLoggedErrors()).toEqual([
      expect.objectContaining({
        name: "Error",
        message: "Test xatosi",
        context: { area: "test" },
      }),
    ]);
    consoleError.mockRestore();
  });

  it("ixtiyoriy tashqi reporterga uzatadi", () => {
    clearLoggedErrors();
    const reporter = vi.fn();
    configureErrorReporter(reporter);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    logError("Tashqi xatolik", { area: "reporter-test" });

    expect(reporter).toHaveBeenCalledWith(
      "Tashqi xatolik",
      { area: "reporter-test" }
    );
    configureErrorReporter(null);
    consoleError.mockRestore();
  });

  it("jurnalni tozalaydi", () => {
    clearLoggedErrors();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    logError("Vaqtinchalik", {});
    clearLoggedErrors();

    expect(getLoggedErrors()).toEqual([]);
    consoleError.mockRestore();
  });
});

describe("global xatolik chegarasi", () => {
  it("o‘zbekcha qayta yuklash holatini ko‘rsatadi va xatoni qayd qiladi", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    function BrokenView() {
      throw new Error("render test error");
    }

    render(
      <ErrorBoundary>
        <BrokenView />
      </ErrorBoundary>
    );

    expect(screen.getByText("Nimadir xato ketdi")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Qayta yuklash" })
    ).toBeInTheDocument();
    expect(consoleError).toHaveBeenCalledWith(
      "[Qora Daftar]",
      expect.objectContaining({
        message: "render test error",
        context: expect.objectContaining({ area: "react-render" }),
      })
    );
  });

  it("oddiy render xatosiz bo‘lsa bolani o‘zgartirmay ko‘rsatadi", () => {
    render(
      <ErrorBoundary>
        <p>Oddiy sahifa</p>
      </ErrorBoundary>
    );
    expect(screen.getByText("Oddiy sahifa")).toBeInTheDocument();
  });
});
