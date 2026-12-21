import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import {
  ThemeProvider,
  CssBaseline,
  Snackbar,
  Alert,
  Button,
  Box,
  CircularProgress,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  TextField,
  List,
  ListItemButton,
  ListItemText,
} from "@mui/material";

import { createAppTheme } from "./theme";
import Sidebar from "./components/Sidebar";
import ResponsiveLayout from "./components/ResponsiveLayout";
import { logError } from "./utils/logger.js";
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
import { formatMoney, getTodayISODate } from "./utils/formatters";
import {
  customerDetailsSchema,
  customerProfileSchema,
  parsePositiveAmount,
} from "./utils/validation";
import { logActivity } from "./utils/auditLog";
import {
  loadCloudState,
  saveCloudState,
  subscribeCloudState,
} from "./lib/cloudState";

const EntryGate = lazy(() => import("./pages/EntryGate.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const Customers = lazy(() => import("./pages/Customers.jsx"));
const Profiles = lazy(() => import("./pages/Profiles.jsx"));
const CustomerProfile = lazy(() => import("./pages/CustomerProfile.jsx"));
const CustomerPortal = lazy(() => import("./pages/CustomerPortal.jsx"));
const Analytics = lazy(() => import("./pages/Analytics.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));

function RouteLoadingFallback() {
  return (
    <Box
      sx={{
        minHeight: 220,
        display: "grid",
        placeContent: "center",
        justifyItems: "center",
        gap: 2,
      }}
    >
      <CircularProgress color="success" />
      <Typography color="text.secondary">Sahifa yuklanmoqda...</Typography>
    </Box>
  );
}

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
  const navigate = useNavigate();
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
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");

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
        logError(error, { area: "storage-load" });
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
        logError(error, { area: "storage-save", label });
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
        logError(error, { area: "session-clear" });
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

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
      if (
        event.key === "/" &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)
      ) {
        event.preventDefault();
        navigate("/");
        window.setTimeout(() => {
          document
            .querySelector('[placeholder="Ism yoki telefon bo‘yicha qidiring..."]')
            ?.focus();
        }, 150);
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [navigate]);

  useEffect(() => {
    if (authUser?.role !== "admin") return;

    let timeoutId;
    const inactivityLimit = 30 * 60 * 1000;
    const resetTimer = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        setAuthUser(null);
        setToast({
          open: true,
          message: "30 daqiqa harakatsizlik tufayli admin sessiyasi tugadi.",
          severity: "warning",
        });
      }, inactivityLimit);
    };
    const activityEvents = ["pointerdown", "keydown", "touchstart", "mousemove"];
    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, resetTimer, { passive: true })
    );
    resetTimer();

    return () => {
      window.clearTimeout(timeoutId);
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, resetTimer)
      );
    };
  }, [authUser?.role]);

  const { customers, setCustomers, storeReady, storeError } = useDebtStore();
  const commandResults = useMemo(() => {
    const query = commandQuery.trim().toLowerCase();
    const pages = [
      { label: "Bosh sahifa", path: "/" },
      { label: "Mijozlar", path: "/customers" },
      { label: "Hisobotlar", path: "/analytics" },
      { label: "Sozlamalar", path: "/settings" },
    ];
    const customerResults = customers
      .filter((customer) =>
        !query ||
        `${customer.name || ""} ${customer.phone || ""}`
          .toLowerCase()
          .includes(query)
      )
      .slice(0, 6)
      .map((customer) => ({
        label: `${customer.name} · ${customer.phone}`,
        path: `/customers/${customer.id}`,
      }));
    return [
      ...pages.filter((item) => !query || item.label.toLowerCase().includes(query)),
      ...customerResults,
    ].slice(0, 10);
  }, [commandQuery, customers]);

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
        logError(error, { area: "cloud-load" });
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
        logError(error, { area: "cloud-save" });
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
      unread: true,
      time: new Date().toLocaleTimeString("uz-UZ", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setMessages((prev) => [...prev, newMsg]);
  };

  const handleMarkThreadRead = (customerId, readerRole = "admin") => {
    const incomingSender = readerRole === "customer" ? "admin" : "customer";
    setMessages((previous) =>
      {
        let changed = false;
        const next = previous.map((message) => {
          if (
            customerId &&
            String(message.customerId || "") !== String(customerId)
          ) return message;
          if (message.sender !== incomingSender || !message.unread) return message;
          changed = true;
          return { ...message, unread: false };
        });
        return changed ? next : previous;
      }
    );
  };

  const handleRegisterCustomer = (newAccount) => {
    const validation = customerDetailsSchema.safeParse(newAccount);
    if (!validation.success) {
      notify(validation.error.issues[0]?.message || "Mijoz ma’lumotlari noto‘g‘ri", "error");
      return;
    }
    const formattedPhone = validation.data.phone;
    const accountWithFormattedPhone = {
      ...newAccount,
      name: validation.data.name,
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
    const validation = customerProfileSchema.safeParse({
      name: updatedAccount.name,
      phone: updatedAccount.phone,
      password: updatedAccount.password || "",
    });
    if (!validation.success) {
      notify(validation.error.issues[0]?.message || "Profil ma’lumotlari noto‘g‘ri", "error");
      return false;
    }
    const { name, phone: formattedPhone, password: cleanPassword } =
      validation.data;
    const newPhoneDigits = normalizeUzPhoneDigits(formattedPhone);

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

    const normalizedAccount = {
      ...updatedAccount,
      name,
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
    const validation = customerDetailsSchema.safeParse(customerData);
    if (!validation.success) {
      notify(validation.error.issues[0]?.message || "Mijoz ma’lumotlari noto‘g‘ri", "error");
      return false;
    }
    if (hasDuplicateUzPhone(customers, validation.data.phone)) {
      notify("Bu telefon raqami oldin ro‘yxatga olingan", "error");
      return false;
    }

    const newCustomer = {
      id: Date.now(),
      name: validation.data.name,
      phone: validation.data.phone,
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
    const validation = customerDetailsSchema.safeParse(updatedData);
    if (!validation.success) {
      notify(validation.error.issues[0]?.message || "Mijoz ma’lumotlari noto‘g‘ri", "error");
      return false;
    }
    if (hasDuplicateUzPhone(customers, validation.data.phone, customerId)) {
      notify("Bu telefon raqami boshqa mijozda mavjud", "error");
      return false;
    }

    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === customerId
          ? {
              ...customer,
              name: validation.data.name,
              phone: validation.data.phone,
            }
          : customer
      )
    );
    setMessages((previous) => [
      {
        id: `debt-notification-${newDebt.id}`,
        customerId,
        customerPhoneDigits: extractUzLocalDigits(customer.phone || ""),
        sender: "system",
        type: "debt_notification",
        text: `Yangi qarz qo‘shildi: ${debtData.productName || "Qo‘shimcha qarz"} — ${formatUzPhoneInput(customer.phone) || customer.phone} uchun ${formatMoney(amount)}.`,
        unread: true,
        date: getTodayISODate(),
      },
      ...(Array.isArray(previous) ? previous : []).slice(0, 99),
    ]);
    notify("Qarzdor ma’lumotlari yangilandi");
    void logActivity(
      "Mijoz ma’lumotlari tahrirlandi",
      { customerName: updatedData.name },
      authUser?.name
    );
    return true;
  };

  const deleteCustomer = (customerIds) => {
    if (authUser?.role === "seller") {
      notify("Seller roli mijoz yoki qarzni o‘chira olmaydi", "error");
      return false;
    }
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
    const projectedDebt = Number(customer.debt || 0) + amount;
    const creditLimit = Number(customer.creditLimit || 0);
    if (
      creditLimit > 0 &&
      projectedDebt > creditLimit &&
      !customer.creditLimitOverride &&
      !debtData.creditLimitOverride
    ) {
      notify("Kredit limiti oshib ketdi. Admin tasdig‘i talab qilinadi.", "error");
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
      installmentType: debtData.installmentType || "none",
      installmentCount: debtData.installmentCount || null,
      installmentPlan: Array.isArray(debtData.installmentPlan)
        ? debtData.installmentPlan
        : [],
      creditLimitOverride: Boolean(debtData.creditLimitOverride),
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

  const acknowledgeDebt = (customerId, debtId, { confirmed, note, status = confirmed ? "confirmed" : "comment" }) => {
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
                        status,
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
    notify(
      status === "rejected"
        ? "Mijoz qarzni rad etdi"
        : status === "confirmed"
          ? "Mijoz qarzni tasdiqladi"
          : "Izoh admin paneliga yuborildi"
    );
    void logActivity(
      "Mijoz qarzni tasdiqladi yoki izoh qoldirdi",
      { customerId: String(customerId), debtId: String(debtId), status },
      authUser?.name
    );
  };

  const renderCommandDialog = () => (
    <Dialog
      open={commandOpen}
      onClose={() => setCommandOpen(false)}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle fontWeight={800}>Tezkor buyruqlar</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          label="Mijoz, qarz yoki sahifa qidiring"
          value={commandQuery}
          onChange={(event) => setCommandQuery(event.target.value)}
          sx={{ mb: 1.5 }}
          inputProps={{ "aria-label": "Tezkor buyruq qidiruvi" }}
        />
        <List disablePadding>
          {commandResults.map((item) => (
            <ListItemButton
              key={`${item.path}-${item.label}`}
              onClick={() => {
                setCommandOpen(false);
                setCommandQuery("");
                navigate(item.path);
              }}
            >
              <ListItemText primary={item.label} />
            </ListItemButton>
          ))}
          {commandResults.length === 0 && (
            <Typography color="text.secondary" sx={{ p: 1.5 }}>
              Natija topilmadi
            </Typography>
          )}
        </List>
      </DialogContent>
    </Dialog>
  );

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
        <Suspense fallback={<RouteLoadingFallback />}>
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
        </Suspense>
        {renderCommandDialog()}
        {renderToast()}
      </ThemeProvider>
    );
  }

  const isAdmin = authUser.role === "admin";
  const canOperateAdmin = isAdmin || authUser.role === "seller";

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
        <ResponsiveLayout
          title={shopName}
          authUser={authUser}
          messages={messages}
          onMarkThreadRead={handleMarkThreadRead}
          sidebarContent={
            <Sidebar
              customers={customers}
              shopName={shopName}
              authUser={authUser}
              onSwitchRole={() => setAuthUser(null)}
            />
          }
        >
          <Suspense fallback={<RouteLoadingFallback />}>
            {canOperateAdmin ? (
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
                      onMarkThreadRead={handleMarkThreadRead}
                      onNotify={notify}
                      shopName={shopName}
                      actorName={authUser?.name || "Admin"}
                      trustRules={adminCredentials?.trustRules}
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
                    isAdmin ? (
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
                    ) : (
                      <Navigate to="/" replace />
                    )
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
                      onMarkThreadRead={handleMarkThreadRead}
                      onAcknowledgeDebt={acknowledgeDebt}
                      onLogout={() => setAuthUser(null)}
                      shopName={shopName}
                    />
                  }
                />
                <Route path="*" element={<Navigate to="/portal" replace />} />
              </Routes>
            )}
          </Suspense>
        </ResponsiveLayout>
      {renderCommandDialog()}
      {renderToast()}
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <DebtStoreProvider initialCustomers={initialCustomers}>
        <AppContent />
      </DebtStoreProvider>
    </BrowserRouter>
  );
}