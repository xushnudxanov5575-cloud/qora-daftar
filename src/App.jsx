import { useEffect, useRef, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider, CssBaseline, Snackbar, Alert } from "@mui/material";

import appTheme from "./theme";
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
  normalizeUzPhoneDigits,
} from "./utils/textHelpers";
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
  passwordHash: encodeSecret("admin123"),
};

// Saqlangan mijoz akkauntlarini admin ro'yxati bilan birlashtirish
function mergeAccountsIntoCustomers(baseCustomers, accounts) {
  const result = Array.isArray(baseCustomers) ? [...baseCustomers] : [];

  (accounts || []).forEach((acc) => {
    const accLocal = extractUzLocalDigits(acc.phone);
    if (!accLocal) return;

    const existingIndex = result.findIndex(
      (c) => extractUzLocalDigits(c.phone) === accLocal
    );

    if (existingIndex === -1) {
      result.unshift({
        id: acc.id || Date.now() + Math.random(),
        name: acc.name || "Yangi mijoz",
        phone: formatUzPhoneInput(acc.phone) || acc.phone,
        debt: 0,
        history: [],
      });
    } else if (acc.name && !result[existingIndex].name) {
      result[existingIndex] = {
        ...result[existingIndex],
        name: acc.name,
      };
    }
  });

  return result;
}

function App() {
  const [shopName, setShopName] = useState(() => {
    return localStorage.getItem("qora-daftar-shop-name") || "Qora Daftar";
  });

  const [adminCredentials, setAdminCredentials] = useState(() => {
    try {
      const saved = localStorage.getItem("qora-daftar-admin-creds");
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          ...defaultAdminCredentials,
          ...parsed,
          passwordHash:
            parsed.passwordHash ||
            encodeSecret(parsed.password || "admin123"),
        };
      }
      return defaultAdminCredentials;
    } catch {
      return defaultAdminCredentials;
    }
  });

  const [customerAccounts, setCustomerAccounts] = useState(() => {
    try {
      const saved = localStorage.getItem("qora-daftar-customer-accounts");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "qora-daftar-customer-accounts",
        JSON.stringify(customerAccounts)
      );
    } catch (err) {
      console.error("Akkauntlarni saqlashda xatolik:", err);
    }
  }, [customerAccounts]);

  const [authUser, setAuthUser] = useState(() => {
    try {
      const saved = localStorage.getItem("qora-daftar-auth-user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (authUser) {
        localStorage.setItem(
          "qora-daftar-auth-user",
          JSON.stringify(authUser)
        );
      } else {
        localStorage.removeItem("qora-daftar-auth-user");
      }
    } catch (error) {
      console.error("Kirish sessiyasini saqlashda xatolik:", error);
    }
  }, [authUser]);

  useEffect(() => {
    localStorage.setItem("qora-daftar-shop-name", shopName);
  }, [shopName]);

  useEffect(() => {
    localStorage.setItem(
      "qora-daftar-admin-creds",
      JSON.stringify(adminCredentials)
    );
  }, [adminCredentials]);

  const [toast, setToast] = useState({
    open: false,
    message: "",
    severity: "success",
  });

  const notify = (message, severity = "success") => {
    setToast({ open: true, message, severity });
  };

  // Dastlabki yuklashdayoq customerAccounts dagi barcha profillarni birlashtirib oladi
  const [customers, setCustomers] = useState(() => {
    try {
      const savedCustomersRaw = localStorage.getItem("qora-daftar-customers");
      const savedAccountsRaw = localStorage.getItem(
        "qora-daftar-customer-accounts"
      );

      const parsedCustomers = savedCustomersRaw
        ? JSON.parse(savedCustomersRaw)
        : initialCustomers;
      const parsedAccounts = savedAccountsRaw
        ? JSON.parse(savedAccountsRaw)
        : [];

      const safeBase = Array.isArray(parsedCustomers)
        ? parsedCustomers
        : initialCustomers;

      return mergeAccountsIntoCustomers(safeBase, parsedAccounts);
    } catch (error) {
      console.error("Yuklashda xatolik:", error);
      return initialCustomers;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "qora-daftar-customers",
        JSON.stringify(customers)
      );
    } catch (error) {
      console.error("Saqlashda xatolik:", error);
    }
  }, [customers]);

  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem("qora-daftar-direct-chats");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
      return [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "qora-daftar-direct-chats",
        JSON.stringify(messages)
      );
    } catch (err) {
      console.error("Chat xabarlarini saqlashda xatolik:", err);
    }
  }, [messages]);

  const [cloudReady, setCloudReady] = useState(false);
  const applyingCloudUpdate = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const hydrateFromCloud = async () => {
      try {
        const payload = await loadCloudState();
        if (cancelled || !payload) return;

        applyingCloudUpdate.current = true;
        if (payload.shopName) setShopName(String(payload.shopName));
        if (payload.adminCredentials) {
          setAdminCredentials(payload.adminCredentials);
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
  }, []);

  useEffect(() => {
    if (!cloudReady || applyingCloudUpdate.current) return;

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
    shopName,
    adminCredentials,
    customerAccounts,
    customers,
    messages,
  ]);

  useEffect(() => {
    const unsubscribe = subscribeCloudState((payload) => {
      if (!payload || typeof payload !== "object") return;

      applyingCloudUpdate.current = true;
      if (payload.shopName) setShopName(String(payload.shopName));
      if (payload.adminCredentials) {
        setAdminCredentials(payload.adminCredentials);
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
  }, []);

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

    setAuthUser(accountWithFormattedPhone);
    notify(`Xush kelibsiz, ${accountWithFormattedPhone.name}!`);
  };

  const handleUpdateCustomerAccount = (updatedAccount) => {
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
    const normalizedAccount = {
      ...updatedAccount,
      phone: formattedPhone,
      passwordHash: cleanPassword
        ? encodeSecret(cleanPassword)
        : updatedAccount.passwordHash,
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

    setAuthUser(normalizedAccount);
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
    return true;
  };

  const deleteCustomer = (customerId) => {
    const target = customers.find((c) => c.id === customerId);
    const targetLocal = target ? extractUzLocalDigits(target.phone) : "";

    setCustomers((previous) =>
      previous.filter((customer) => customer.id !== customerId)
    );

    if (targetLocal) {
      setCustomerAccounts((prev) =>
        prev.filter((acc) => extractUzLocalDigits(acc.phone) !== targetLocal)
      );
    }

    notify("Profil ro‘yxatdan o‘chirildi", "info");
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
      restoredAccounts = backup.customerAccounts;
      setCustomerAccounts(restoredAccounts);
    }
    if (Array.isArray(backup.messages)) setMessages(backup.messages);
    if (backup.adminCredentials) {
      setAdminCredentials(backup.adminCredentials);
      localStorage.setItem(
        "qora-daftar-admin-creds",
        JSON.stringify(backup.adminCredentials)
      );
    }
    setCustomers(
      mergeAccountsIntoCustomers(importedCustomers, restoredAccounts)
    );

    if (backup.shopName) {
      localStorage.setItem("qora-daftar-shop-name", String(backup.shopName));
    }
  };

  const addDebt = (customerId, debtData) => {
    const newDebt = {
      id: Date.now() + Math.random(),
      type: "debt",
      title: debtData.productName || "Qo‘shimcha qarz",
      amount: debtData.amount,
      originalAmount: debtData.amount,
      paidAmount: 0,
      remainingAmount: debtData.amount,
      status: "active",
      quantity: debtData.quantity || null,
      note: debtData.note || "",
      dueDate: debtData.dueDate || null,
      date: new Date().toLocaleDateString("sv-SE"),
    };

    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === customerId
          ? {
              ...customer,
              debt: Number(customer.debt || 0) + debtData.amount,
              history: [newDebt, ...(customer.history || [])],
            }
          : customer
      )
    );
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
                        date: new Date().toLocaleDateString("sv-SE"),
                      },
                    }
                  : item
              ),
            }
          : customer
      )
    );
    notify("Tasdiq va izoh admin paneliga yuborildi");
  };

  const renderToast = () => (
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
  );

  if (!authUser) {
    return (
      <ThemeProvider theme={appTheme}>
        <CssBaseline />
        <EntryGate
          shopName={shopName}
          customerAccounts={customerAccounts}
          onRegisterCustomer={handleRegisterCustomer}
          onLoginCustomer={(account) => {
            setAuthUser(account);
            notify(`Xush kelibsiz, ${account.name}!`);
          }}
          onLoginAdmin={(adminProfile) => {
            setAuthUser(adminProfile);
            notify("Admin paneliga xush kelibsiz!");
          }}
          adminCredentials={adminCredentials}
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
                      editCustomer={editCustomer}
                      deleteCustomer={deleteCustomer}
                      onRestoreBackup={restoreBackup}
                    />
                  }
                />

                <Route
                  path="/customers"
                  element={
                    <Customers
                      customers={customers}
                      setCustomers={setCustomers}
                      addCustomer={addCustomer}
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
                      customerAccounts={customerAccounts}
                      messages={messages}
                      onRestoreBackup={restoreBackup}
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

export default App;