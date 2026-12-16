import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import {
  ThemeProvider,
  CssBaseline,
  Snackbar,
  Alert,
  Button,
  Box,
  CircularProgress,
  Typography,
} from "@mui/material";

import { createAppTheme } from "./theme";
import EntryGate from "./pages/EntryGate";
import Sidebar from "./components/Sidebar";
import ResponsiveLayout from "./components/ResponsiveLayout";
import Dashboard from "./pages/Dashboard";
import Customers from "./pages/Customers";
import Profiles from "./pages/Profiles";
import CustomerProfile from "./pages/CustomerProfile";
import CustomerPortal from "./pages/CustomerPortal";
import Analytics from "./pages/Analytics";
import Settings from "./pages/Settings";
import {
  encodeSecret,
  extractUzLocalDigits,
  formatUzPhoneInput,
  hasDuplicateUzPhone,
  isHashedSecret,
  LEGACY_DEFAULT_ADMIN_SECRET,
  normalizeUzPhoneDigits,
} from "./utils/textHelpers";
import { mergeAccountsIntoCustomers } from "./utils/customerUtils";
import useDebtStore, { DebtStoreProvider } from "./hooks/useDebtStore";
import { api, STORAGE_KEYS } from "./utils/storage";
import { getTodayISODate } from "./utils/formatters";
import { parsePositiveAmount } from "./utils/validation";
import { logActivity } from "./utils/auditLog";
import {
  loadCloudState,
  saveCloudState,
  subscribeCloudState,
} from "./lib/cloudState";

const initialCustomers = [
  {
    id: 1,
    name: "Ali Valiyev",
    phone: "+998 90 123 45 67",
    debt: 450000,
    history: [
      {
        id: 1,
        type: "debt",
        title: "Boshlang‘ich qarz",
        amount: 450000,
        date: "2026-11-20",
      },
    ],
  },
  {
    id: 2,
    name: "Sardor Karimov",
    phone: "+998 91 234 56 78",
    debt: 1250000,
    history: [
      {
        id: 2,
        type: "debt",
        title: "Mahsulot olindi",
        amount: 1250000,
        date: "2026-11-21",
      },
    ],
  },
  {
    id: 3,
    name: "Dilshod Rahimov",
    phone: "+998 93 345 67 89",
    debt: 320000,
    history: [
      {
        id: 3,
        type: "debt",
        title: "Mahsulot olindi",
        amount: 320000,
        date: "2026-11-22",
      },
    ],
  },
  {
    id: 4,
    name: "Jasur Ismoilov",
    phone: "+998 94 456 78 90",
    debt: 780000,
    history: [
      {
        id: 4,
        type: "debt",
        title: "Mahsulot olindi",
        amount: 780000,
        date: "2026-11-23",
      },
    ],
  },
];

const defaultAdminCredentials = {
  name: "Do‘kon Admini",
  login: "admin",
  passwordHash: LEGACY_DEFAULT_ADMIN_SECRET,
};

function normalizeAdminCredentials(credentials) {
  const saved = credentials && typeof credentials === "object" ? { ...credentials } : {};
  const passwordHash =
    saved.passwordHash || saved.password || LEGACY_DEFAULT_ADMIN_SECRET;
  delete saved.password;
  return { ...defaultAdminCredentials, ...saved, passwordHash };
}

function AppContent() {
  const [shopName, setShopName] = useState("Qora Daftar");
  const [adminCredentials, setAdminCredentials] = useState(defaultAdminCredentials);
  const [customerAccounts, setCustomerAccounts] = useState([]);
  const [authUser, setAuthUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [darkMode, setDarkMode] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [toast, setToast] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const [undoDeleteSnapshot, setUndoDeleteSnapshot] = useState(null);
  const [undoSnackbarKey, setUndoSnackbarKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const loadLocalState = async () => {
      try {
        await api.migrateLegacyStorage();
        const [
          savedShopName,
          savedCredentials,
          savedAccounts,
          savedUser,
          savedMessages,
          savedDarkMode,
        ] =
          await Promise.all([
            api.get(STORAGE_KEYS.shopName),
            api.get(STORAGE_KEYS.adminCredentials),
            api.get(STORAGE_KEYS.customerAccounts),
            api.get(STORAGE_KEYS.authUser),
            api.get(STORAGE_KEYS.messages),
            api.get(STORAGE_KEYS.darkMode),
          ]);
        if (cancelled) return;

        if (typeof savedShopName === "string" && savedShopName.trim()) {
          setShopName(savedShopName);
        }
        setAdminCredentials(normalizeAdminCredentials(savedCredentials));
        setCustomerAccounts(Array.isArray(savedAccounts) ? savedAccounts : []);
        if (savedUser && typeof savedUser === "object") {
          const safeUser = { ...savedUser };
          delete safeUser.password;
          delete safeUser.passwordHash;
          setAuthUser(safeUser);
        }
        setMessages(Array.isArray(savedMessages) ? savedMessages : []);
        if (typeof savedDarkMode === "boolean") setDarkMode(savedDarkMode);
        setStorageReady(true);
      } catch (error) {
        console.error("IndexedDB ma’lumotlarini yuklashda xatolik:", error);
        if (!cancelled) setStorageError(error.message || "Ma’lumotlarni yuklab bo‘lmadi");
      }
    };

    loadLocalState();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistState = useCallback(
    (key, value, label) => {
      if (!storageReady) return;
      api.set(key, value).catch((error) => {
        console.error(`${label} IndexedDB’da saqlanmadi:`, error);
        setToast({
          open: true,
          message: `${label} saqlanmadi. Ma’lumot yo‘qolmasligi uchun sahifani yopmang.`,
          severity: "error",
        });
      });
    },
    [storageReady]
  );

  useEffect(() => {
    persistState(STORAGE_KEYS.shopName, shopName, "Do‘kon nomi");
  }, [persistState, shopName]);
  useEffect(() => {
    persistState(STORAGE_KEYS.adminCredentials, adminCredentials, "Admin sozlamalari");
  }, [adminCredentials, persistState]);
  useEffect(() => {
    persistState(STORAGE_KEYS.customerAccounts, customerAccounts, "Mijoz akkauntlari");
  }, [customerAccounts, persistState]);
  useEffect(() => {
    if (authUser) persistState(STORAGE_KEYS.authUser, authUser, "Kirish sessiyasi");
    else if (storageReady) {
      api.delete(STORAGE_KEYS.authUser).catch((error) => {
        console.error("Kirish sessiyasini o‘chirib bo‘lmadi:", error);
      });
    }
  }, [authUser, persistState, storageReady]);
  useEffect(() => {
    persistState(STORAGE_KEYS.messages, messages, "Chat xabarlari");
  }, [messages, persistState]);
  useEffect(() => {
    persistState(STORAGE_KEYS.darkMode, darkMode, "Tungi rejim");
  }, [darkMode, persistState]);

  const appTheme = useMemo(
    () => createAppTheme(darkMode ? "dark" : "light"),
    [darkMode]
  );

  const notify = (message, severity = "success") => {
    setToast({ open: true, message, severity });
  };

  const { customers, setCustomers, storeReady, storeError } = useDebtStore();

  const [cloudReady, setCloudReady] = useState(false);
  const applyingCloudUpdate = useRef(false);

  useEffect(() => {
    if (!storageReady || !storeReady) return;
    let cancelled = false;

    const hydrateFromCloud = async () => {
      try {
        const payload = await loadCloudState();
        if (cancelled || !payload) return;

        applyingCloudUpdate.current = true;
        if (payload.shopName) setShopName(String(payload.shopName));
        if (payload.adminCredentials) {
          setAdminCredentials(normalizeAdminCredentials(payload.adminCredentials));
        }
        if (Array.isArray(payload.customerAccounts)) {
          setCustomerAccounts(payload.customerAccounts);
        }
        if (Array.isArray(payload.messages)) {
          setMessages(payload.messages);
        }
        if (Array.isArray(payload.customers)) {
          const accounts = Array.isArray(payload.customerAccounts)
            ? payload.customerAccounts
            : [];
          setCustomers(
            mergeAccountsIntoCustomers(payload.customers, accounts)
          );
        }
      } catch (error) {
        console.error("Bulut ma’lumotlarini yuklashda xatolik:", error);
      } finally {
        if (!cancelled) {
          setCloudReady(true);
          window.setTimeout(() => {
            applyingCloudUpdate.current = false;
          }, 1000);
        }
      }
    };

    hydrateFromCloud();
    return () => {
      cancelled = true;
    };
  }, [setCustomers, storageReady, storeReady]);

  useEffect(() => {
    if (!cloudReady || !storageReady || !storeReady || applyingCloudUpdate.current) return;

    const timer = window.setTimeout(() => {
      saveCloudState({
        shopName,
        adminCredentials,
        customerAccounts,
        customers,
        messages,
        updatedAt: new Date().toISOString(),
      }).catch((error) => {
        console.error("Bulut ma’lumotlarini saqlashda xatolik:", error);
      });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [
    cloudReady,
    storageReady,
    storeReady,
    shopName,
    adminCredentials,
    customerAccounts,
    customers,
    messages,
  ]);

  useEffect(() => {
    if (!storageReady || !storeReady) return;
    const unsubscribe = subscribeCloudState((payload) => {
      if (!payload || typeof payload !== "object") return;

      applyingCloudUpdate.current = true;
      if (payload.shopName) setShopName(String(payload.shopName));
      if (payload.adminCredentials) {
        setAdminCredentials(normalizeAdminCredentials(payload.adminCredentials));
      }
      if (Array.isArray(payload.customerAccounts)) {
        setCustomerAccounts(payload.customerAccounts);
      }
      if (Array.isArray(payload.messages)) {
        setMessages(payload.messages);
      }
      if (Array.isArray(payload.customers)) {
        const accounts = Array.isArray(payload.customerAccounts)
          ? payload.customerAccounts
          : [];
        setCustomers(
          mergeAccountsIntoCustomers(payload.customers, accounts)
        );
      }

      window.setTimeout(() => {
        applyingCloudUpdate.current = false;
      }, 1000);
    });

    return unsubscribe;
  }, [setCustomers, storageReady, storeReady]);

  const handleSendDirectMessage = ({
    customerId,
    customerPhone,
    customerName,
    sender,
    text,
  }) => {
    const cleanPhone = formatUzPhoneInput(customerPhone) || customerPhone;
    const newMsg = {
      id: Date.now() + Math.random(),
      customerId,
      customerPhone: cleanPhone,
      customerPhoneDigits: extractUzLocalDigits(cleanPhone),
      customerName,
      sender,
      text,
      time: new Date().toLocaleTimeString("uz-UZ", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  const handleRegisterCustomer = (newAccount) => {
    const formattedPhone =
      formatUzPhoneInput(newAccount.phone) || newAccount.phone;
    const accountWithFormattedPhone = {
      ...newAccount,
      phone: formattedPhone,
    };

    const nextAccounts = [accountWithFormattedPhone, ...customerAccounts];
    setCustomerAccounts(nextAccounts);

    setCustomers((prev) =>
      mergeAccountsIntoCustomers(prev, [accountWithFormattedPhone])
    );

    const safeAccount = { ...accountWithFormattedPhone };
    delete safeAccount.passwordHash;
    delete safeAccount.password;
    setAuthUser(safeAccount);
    notify(`Xush kelibsiz, ${accountWithFormattedPhone.name}!`);
    void logActivity(
      "Mijoz akkaunti yaratildi",
      { customerName: accountWithFormattedPhone.name },
      accountWithFormattedPhone.name
    );
  };

  const handleUpdateCustomerAccount = async (updatedAccount) => {
    const formattedPhone =
      formatUzPhoneInput(updatedAccount.phone) || updatedAccount.phone;
    const newPhoneDigits = normalizeUzPhoneDigits(updatedAccount.phone);
    if (!newPhoneDigits) {
      notify("Telefon raqamini to‘liq kiriting (9 ta raqam)", "error");
      return false;
    }

    const previousAccount = customerAccounts.find(
      (acc) => acc.id === updatedAccount.id
    );
    const oldLocal = normalizeUzPhoneDigits(previousAccount?.phone || "");
    const matchingCustomer = customers.find(
      (customer) =>
        (oldLocal &&
          normalizeUzPhoneDigits(customer.phone) === oldLocal) ||
        String(customer.id) === String(updatedAccount.id)
    );
    if (
      hasDuplicateUzPhone(customers, formattedPhone, matchingCustomer?.id) ||
      customerAccounts.some(
        (account) =>
          String(account.id) !== String(updatedAccount.id) &&
          normalizeUzPhoneDigits(account.phone) === newPhoneDigits
      )
    ) {
      notify("Bu telefon raqami boshqa akkauntda ishlatilgan", "error");
      return false;
    }

    const cleanPassword = String(updatedAccount.password || "").trim();
    if (cleanPassword && cleanPassword.length < 8) {
      notify("Parol kamida 8 ta belgidan iborat bo‘lishi kerak", "error");
      return false;
    }
    const normalizedAccount = {
      ...updatedAccount,
      phone: formattedPhone,
      passwordHash: cleanPassword
        ? await encodeSecret(cleanPassword)
        : previousAccount?.passwordHash || previousAccount?.password,
    };
    delete normalizedAccount.password;

    const newLocal = newPhoneDigits;

    setCustomerAccounts((prev) =>
      prev.map((acc) =>
        acc.id === normalizedAccount.id ? normalizedAccount : acc
      )
    );

    setCustomers((prev) =>
      prev.map((c) =>
        (oldLocal && extractUzLocalDigits(c.phone) === oldLocal) ||
        (newLocal && extractUzLocalDigits(c.phone) === newLocal) ||
        String(c.id) === String(normalizedAccount.id)
          ? {
              ...c,
              name: normalizedAccount.name,
              phone: formattedPhone,
            }
          : c
      )
    );

    const safeAccount = { ...normalizedAccount };
    delete safeAccount.passwordHash;
    setAuthUser(safeAccount);
    notify("Profil ma’lumotlari saqlandi");
    return true;
  };

  const addCustomer = (customerData) => {
    const phoneDigits = normalizeUzPhoneDigits(customerData.phone);
    if (!phoneDigits) {
      notify("Telefon raqamini to‘liq kiriting (9 ta raqam)", "error");
      return false;
    }
    if (hasDuplicateUzPhone(customers, customerData.phone)) {
      notify("Bu telefon raqami oldin ro‘yxatga olingan", "error");
      return false;
    }

    const newCustomer = {
      id: Date.now(),
      name: customerData.name,
      phone: formatUzPhoneInput(customerData.phone) || customerData.phone,
      debt: 0,
      history: [],
    };
    setCustomers((previous) => [newCustomer, ...previous]);
    notify(`Yangi qarzdor qo‘shildi: ${newCustomer.name}`);
    void logActivity(
      "Mijoz qo‘shildi",
      { customerName: newCustomer.name },
      authUser?.name
    );
    return true;
  };

  const editCustomer = (customerId, updatedData) => {
    const phoneDigits = normalizeUzPhoneDigits(updatedData.phone);
    if (!phoneDigits) {
      notify("Telefon raqamini to‘liq kiriting (9 ta raqam)", "error");
      return false;
    }
    if (hasDuplicateUzPhone(customers, updatedData.phone, customerId)) {
      notify("Bu telefon raqami boshqa mijozda mavjud", "error");
      return false;
    }

    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === customerId
          ? {
              ...customer,
              name: updatedData.name,
              phone: formatUzPhoneInput(updatedData.phone) || updatedData.phone,
            }
          : customer
      )
    );
    notify("Qarzdor ma’lumotlari yangilandi");
    void logActivity(
      "Mijoz ma’lumotlari tahrirlandi",
      { customerName: updatedData.name },
      authUser?.name
    );
    return true;
  };

  const deleteCustomer = (customerIds) => {
    const requestedIds = new Set(
      (Array.isArray(customerIds) ? customerIds : [customerIds]).map(String)
    );
    const deletedCustomers = customers
      .map((customer, index) => ({ customer, index }))
      .filter(({ customer }) => requestedIds.has(String(customer.id)));
    if (deletedCustomers.length === 0) return;

    const deletedPhones = new Set(
      deletedCustomers
        .map(({ customer }) => extractUzLocalDigits(customer.phone))
        .filter(Boolean)
    );
    const deletedAccounts = customerAccounts
      .map((account, index) => ({ account, index }))
      .filter(({ account }) => deletedPhones.has(extractUzLocalDigits(account.phone)));
    const deletedIds = new Set(
      deletedCustomers.map(({ customer }) => String(customer.id))
    );

    setCustomers((previous) =>
      previous.filter((customer) => !deletedIds.has(String(customer.id)))
    );
    if (deletedPhones.size > 0) {
      setCustomerAccounts((previous) =>
        previous.filter(
          (account) => !deletedPhones.has(extractUzLocalDigits(account.phone))
        )
      );
    }

    setUndoDeleteSnapshot({
      customers: deletedCustomers,
      accounts: deletedAccounts,
    });
    setUndoSnackbarKey((previous) => previous + 1);
    deletedCustomers.forEach(({ customer }) => {
      void logActivity(
        "Mijoz o‘chirildi",
        { customerName: customer.name || "Noma’lum mijoz" },
        authUser?.name
      );
    });
  };

  const clearCustomers = () => {
    if (customers.length === 0) return;
    setUndoDeleteSnapshot({
      customers: customers.map((customer, index) => ({ customer, index })),
      accounts: [],
    });
    setUndoSnackbarKey((previous) => previous + 1);
    setCustomers([]);
    void logActivity(
      "Barcha mijozlar o‘chirildi",
      { count: customers.length },
      authUser?.name
    );
  };

  const undoCustomerDeletion = () => {
    if (!undoDeleteSnapshot) return;

    const customerConflict = undoDeleteSnapshot.customers.some(
      ({ customer: deleted }) =>
        customers.some((current) => {
          if (String(current.id) === String(deleted.id)) return true;
          const deletedPhone = normalizeUzPhoneDigits(deleted.phone);
          return (
            deletedPhone &&
            normalizeUzPhoneDigits(current.phone) === deletedPhone
          );
        })
    );
    const accountConflict = undoDeleteSnapshot.accounts.some(
      ({ account: deleted }) =>
        customerAccounts.some((current) => {
          if (String(current.id) === String(deleted.id)) return true;
          const deletedPhone = normalizeUzPhoneDigits(deleted.phone);
          return (
            deletedPhone &&
            normalizeUzPhoneDigits(current.phone) === deletedPhone
          );
        })
    );
    if (customerConflict || accountConflict) {
      notify(
        "Bekor qilib bo‘lmadi: telefon raqami yoki profil qayta ishlatilgan",
        "warning"
      );
      setUndoDeleteSnapshot(null);
      return;
    }

    setCustomers((previous) => {
      const restored = [...previous];
      undoDeleteSnapshot.customers
        .slice()
        .sort((left, right) => left.index - right.index)
        .forEach(({ customer, index }) => {
          restored.splice(Math.min(index, restored.length), 0, customer);
        });
      return restored;
    });
    if (undoDeleteSnapshot.accounts.length > 0) {
      setCustomerAccounts((previous) => {
        const restored = [...previous];
        undoDeleteSnapshot.accounts
          .slice()
          .sort((left, right) => left.index - right.index)
          .forEach(({ account, index }) => {
            restored.splice(Math.min(index, restored.length), 0, account);
          });
        return restored;
      });
    }
    setUndoDeleteSnapshot(null);
    notify("O‘chirish bekor qilindi", "success");
  };

  const updateAdminCredentials = (updatedCredentials) => {
    if (!isHashedSecret(updatedCredentials?.passwordHash)) {
      throw new Error("Admin paroli xavfsiz xesh formatida bo‘lishi kerak");
    }
    const safeCredentials = { ...updatedCredentials };
    delete safeCredentials.password;
    setAdminCredentials(safeCredentials);
    return true;
  };

  const migrateCustomerPassword = (accountId, passwordHash) => {
    if (!isHashedSecret(passwordHash)) {
      throw new Error("Mijoz paroli xavfsiz xesh formatida bo‘lishi kerak");
    }
    setCustomerAccounts((previous) =>
      previous.map((account) =>
        String(account.id) === String(accountId)
          ? (() => {
              const updated = { ...account, passwordHash };
              delete updated.password;
              return updated;
            })()
          : account
      )
    );
  };

  const restoreBackup = (backup) => {
    if (!backup || typeof backup !== "object") {
      throw new Error("Zaxira fayl formati noto‘g‘ri");
    }

    const importedCustomers = Array.isArray(backup)
      ? backup
      : backup.customers;
    if (!Array.isArray(importedCustomers)) {
      throw new Error("Zaxirada mijozlar ro‘yxati topilmadi");
    }

    const validCustomers = importedCustomers.every(
      (customer) =>
        customer &&
        typeof customer.name === "string" &&
        typeof customer.phone === "string" &&
        Number.isFinite(Number(customer.debt)) &&
        Array.isArray(customer.history)
    );
    if (!validCustomers) {
      throw new Error("Zaxira faylidagi mijozlar ma’lumotlari noto‘g‘ri");
    }

    if (backup.shopName) setShopName(String(backup.shopName));
    let restoredAccounts = customerAccounts;
    if (Array.isArray(backup.customerAccounts)) {
      restoredAccounts = backup.customerAccounts.map((account) => {
        const existing = customerAccounts.find(
          (savedAccount) =>
            String(savedAccount.id) === String(account.id) ||
            normalizeUzPhoneDigits(savedAccount.phone) ===
              normalizeUzPhoneDigits(account.phone)
        );
        const restored = { ...existing, ...account };
        delete restored.passwordHash;
        delete restored.password;
        if (existing?.passwordHash || existing?.password) {
          restored.passwordHash = existing.passwordHash || existing.password;
        }
        return restored;
      });
      setCustomerAccounts(restoredAccounts);
    }
    if (Array.isArray(backup.messages)) setMessages(backup.messages);
    if (backup.adminCredentials) {
      setAdminCredentials((previous) => ({
        ...previous,
        ...(backup.adminCredentials.name
          ? { name: backup.adminCredentials.name }
          : {}),
        ...(backup.adminCredentials.login
          ? { login: backup.adminCredentials.login }
          : {}),
      }));
    }
    setCustomers(
      mergeAccountsIntoCustomers(importedCustomers, restoredAccounts)
    );

  };

  const addDebt = (customerId, debtData) => {
    const amount = parsePositiveAmount(debtData.amount);
    if (!amount) {
      notify("Qarz summasi musbat butun va 1 trillion so‘mdan oshmagan bo‘lishi kerak", "error");
      return false;
    }
    const customer = customers.find(
      (item) => String(item.id) === String(customerId)
    );
    if (!customer || !parsePositiveAmount(Number(customer.debt || 0) + amount)) {
      notify("Mijozning jami qarzi 1 trillion so‘mdan oshmasligi kerak", "error");
      return false;
    }
    const newDebt = {
      id: Date.now() + Math.random(),
      type: "debt",
      title: debtData.productName || "Qo‘shimcha qarz",
      amount,
      originalAmount: amount,
      paidAmount: 0,
      remainingAmount: amount,
      status: "active",
      items: Array.isArray(debtData.items) ? debtData.items : [],
      quantity: debtData.quantity || null,
      note: debtData.note || "",
      dueDate: debtData.dueDate || null,
      date: getTodayISODate(),
    };

    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === customerId
          ? {
              ...customer,
              debt: Number(customer.debt || 0) + amount,
              history: [newDebt, ...(customer.history || [])],
            }
          : customer
      )
    );
    void logActivity(
      "Qarz qo‘shildi",
      {
        customerName: customer.name,
        title: debtData.productName || "Qo‘shimcha qarz",
        amount,
      },
      authUser?.name
    );
    return true;
  };

  const acknowledgeDebt = (customerId, debtId, { confirmed, note }) => {
    setCustomers((previous) =>
      previous.map((customer) =>
        String(customer.id) === String(customerId)
          ? {
              ...customer,
              history: (customer.history || []).map((item) =>
                item.type === "debt" && String(item.id) === String(debtId)
                  ? {
                      ...item,
                      customerAcknowledgement: {
                        confirmed: Boolean(confirmed),
                        note: String(note || "").trim(),
                        date: getTodayISODate(),
                      },
                    }
                  : item
              ),
            }
          : customer
      )
    );
    notify("Tasdiq va izoh admin paneliga yuborildi");
    void logActivity(
      "Mijoz qarzni tasdiqladi yoki izoh qoldirdi",
      { customerId: String(customerId), debtId: String(debtId) },
      authUser?.name
    );
  };

  const renderToast = () => (
    <>
      <Snackbar
        open={toast.open}
        autoHideDuration={3000}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={toast.severity}
          variant="filled"
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          sx={{ borderRadius: 3, fontWeight: 600 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
      <Snackbar
        key={undoSnackbarKey}
        open={Boolean(undoDeleteSnapshot)}
        autoHideDuration={5000}
        onClose={() => setUndoDeleteSnapshot(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity="info"
          variant="filled"
          action={
            <Button color="inherit" size="small" onClick={undoCustomerDeletion}>
              Bekor qilish
            </Button>
          }
          sx={{ borderRadius: 3, fontWeight: 600 }}
        >
          {undoDeleteSnapshot?.customers.length === 1
            ? "Mijoz o‘chirildi"
            : `${undoDeleteSnapshot?.customers.length || 0} ta mijoz o‘chirildi`}
        </Alert>
      </Snackbar>
    </>
  );

  if (storageError || storeError) {
    return (
      <ThemeProvider theme={appTheme}>
        <CssBaseline />
        <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3 }}>
          <Alert severity="error" sx={{ maxWidth: 560 }}>
            Ma’lumotlar omborini ochib bo‘lmadi: {storageError || storeError}.
            Brauzer IndexedDB ruxsatini tekshiring va sahifani qayta yuklang.
          </Alert>
        </Box>
      </ThemeProvider>
    );
  }

  if (!storageReady || !storeReady) {
    return (
      <ThemeProvider theme={appTheme}>
        <CssBaseline />
        <Box
          sx={{
            minHeight: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 2,
          }}
        >
          <CircularProgress color="success" />
          <Typography color="text.secondary">Ma’lumotlar yuklanmoqda...</Typography>
        </Box>
      </ThemeProvider>
    );
  }

  if (!authUser) {
    return (
      <ThemeProvider theme={appTheme}>
        <CssBaseline />
        <EntryGate
          shopName={shopName}
          customerAccounts={customerAccounts}
          onRegisterCustomer={handleRegisterCustomer}
          onLoginCustomer={(account) => {
            const safeAccount = { ...account };
            delete safeAccount.passwordHash;
            delete safeAccount.password;
            setAuthUser(safeAccount);
            notify(`Xush kelibsiz, ${account.name}!`);
          }}
          onLoginAdmin={(adminProfile) => {
            setAuthUser(adminProfile);
            notify("Admin paneliga xush kelibsiz!");
          }}
          adminCredentials={adminCredentials}
          onUpdateAdminCredentials={updateAdminCredentials}
          onMigrateCustomerPassword={migrateCustomerPassword}
        />
        {renderToast()}
      </ThemeProvider>
    );
  }

  const isAdmin = authUser.role === "admin";

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <BrowserRouter>
        <ResponsiveLayout
          title={shopName}
          authUser={authUser}
          sidebarContent={
            <Sidebar
              customers={customers}
              shopName={shopName}
              authUser={authUser}
              onSwitchRole={() => setAuthUser(null)}
            />
          }
        >
          {isAdmin ? (
              <Routes>
                <Route
                  path="/"
                  element={
                    <Dashboard
                      customers={customers}
                      setCustomers={setCustomers}
                      addCustomer={addCustomer}
                      addDebt={addDebt}
                      editCustomer={editCustomer}
                      deleteCustomer={deleteCustomer}
                      onRestoreBackup={restoreBackup}
                      customerAccounts={customerAccounts}
                      messages={messages}
                      shopName={shopName}
                      adminCredentials={adminCredentials}
                      authUser={authUser}
                      darkMode={darkMode}
                      setDarkMode={setDarkMode}
                      onLogout={() => setAuthUser(null)}
                    />
                  }
                />

                <Route
                  path="/customers"
                  element={
                    <Customers
                      customers={customers}
                      addCustomer={addCustomer}
                      addDebt={addDebt}
                      editCustomer={editCustomer}
                      deleteCustomer={deleteCustomer}
                    />
                  }
                />

                <Route
                  path="/profiles"
                  element={
                    <Profiles customers={customers} messages={messages} />
                  }
                />

                <Route
                  path="/customers/:id"
                  element={
                    <CustomerProfile
                      customers={customers}
                      setCustomers={setCustomers}
                      addDebt={addDebt}
                      messages={messages}
                      onSendMessage={handleSendDirectMessage}
                      onNotify={notify}
                      shopName={shopName}
                      actorName={authUser?.name || "Admin"}
                    />
                  }
                />

                <Route
                  path="/analytics"
                  element={<Analytics customers={customers} />}
                />

                <Route
                  path="/settings"
                  element={
                    <Settings
                      customers={customers}
                      setCustomers={setCustomers}
                      shopName={shopName}
                      setShopName={setShopName}
                      adminCredentials={adminCredentials}
                      setAdminCredentials={setAdminCredentials}
                      onUpdateAdminCredentials={updateAdminCredentials}
                      customerAccounts={customerAccounts}
                      messages={messages}
                      onRestoreBackup={restoreBackup}
                      onClearCustomers={clearCustomers}
                      darkMode={darkMode}
                      setDarkMode={setDarkMode}
                    />
                  }
                />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
          ) : (
              <Routes>
                <Route
                  path="/portal"
                  element={
                    <CustomerPortal
                      authUser={authUser}
                      onUpdateCustomerAccount={handleUpdateCustomerAccount}
                      customers={customers}
                      messages={messages}
                      onSendMessage={handleSendDirectMessage}
                      onAcknowledgeDebt={acknowledgeDebt}
                      onLogout={() => setAuthUser(null)}
                      shopName={shopName}
                    />
                  }
                />
                <Route path="*" element={<Navigate to="/portal" replace />} />
              </Routes>
          )}
        </ResponsiveLayout>
      </BrowserRouter>
      {renderToast()}
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <DebtStoreProvider initialCustomers={initialCustomers}>
      <AppContent />
    </DebtStoreProvider>
  );
}