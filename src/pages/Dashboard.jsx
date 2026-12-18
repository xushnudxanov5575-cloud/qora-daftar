import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "@e965/xlsx";

import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Stack,
  MenuItem,
  Chip,
} from "@mui/material";

import BackupIcon from "@mui/icons-material/Backup";
import RestoreIcon from "@mui/icons-material/Restore";
import FileUploadIcon from "@mui/icons-material/FileUpload";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import PhoneField from "../components/PhoneField";
import StatsCards from "../components/StatsCards";
import DebtForm from "../components/DebtForm";
import DebtTable from "../components/DebtTable";
import DueReminderBanner from "../components/DueReminderBanner";
import {
  formatUzPhoneInput,
  hasDuplicateUzPhone,
  normalizeUzPhoneDigits,
} from "../utils/textHelpers";
import {
  getCustomerDebtSummaries,
  isDebtOverdue,
  normalizeSearchText,
} from "../utils/debtUtils";
import { formatMoney } from "../utils/formatters";
import { parsePositiveAmount } from "../utils/validation";
import { parseDebtExcelRows } from "../utils/excelImport";
import { logError } from "../utils/logger.js";

const DASHBOARD_FILTERS_KEY = "qora-daftar-dashboard-filters";

function readDashboardFilters() {
  try {
    const saved = JSON.parse(
      globalThis.sessionStorage.getItem(DASHBOARD_FILTERS_KEY) || "{}"
    );
    return {
      search: typeof saved.search === "string" ? saved.search : "",
      filterStatus: ["all", "active", "overdue", "paid"].includes(
        saved.filterStatus
      )
        ? saved.filterStatus
        : "all",
    };
  } catch (error) {
    logError(error, { area: "dashboard-filter-load" });
    return { search: "", filterStatus: "all" };
  }
}

export default function Dashboard({
  customers,
  setCustomers,
  addCustomer,
  addDebt,
  editCustomer,
  deleteCustomer,
  onRestoreBackup,
  customerAccounts = [],
  messages = [],
  shopName = "Qora Daftar",
  adminCredentials,
  authUser,
  darkMode = false,
  setDarkMode,
  onLogout,
}) {
  const navigate = useNavigate();

  const [dashboardFilters, setDashboardFilters] = useState(readDashboardFilters);
  const search = dashboardFilters.search;
  const filterStatus = dashboardFilters.filterStatus;
  const setSearch = (value) =>
    setDashboardFilters((previous) => ({ ...previous, search: value }));
  const setFilterStatus = (value) =>
    setDashboardFilters((previous) => ({ ...previous, filterStatus: value }));

  // Yangi qarzdor oynasi
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  const [debtCustomer, setDebtCustomer] = useState(null);
  const [debtSelectorOpen, setDebtSelectorOpen] = useState(false);
  const [selectedDebtCustomerId, setSelectedDebtCustomerId] = useState("");
  const [monthAnchor] = useState(() => new Date());

  // Tahrirlash oynasi
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");

  // O'chirishni tasdiqlash oynasi
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [excelImportMessage, setExcelImportMessage] = useState(null);

  useEffect(() => {
    try {
      globalThis.sessionStorage.setItem(
        DASHBOARD_FILTERS_KEY,
        JSON.stringify(dashboardFilters)
      );
    } catch (error) {
      logError(error, { area: "dashboard-filter-save" });
    }
  }, [dashboardFilters]);

  const filteredCustomers = useMemo(() => {
    const query = normalizeSearchText(search);
    const phoneQuery = search.replace(/\D/g, "");
    return customers.filter((customer) => {
      const nameMatches = normalizeSearchText(
        `${customer.name} ${customer.phone}`
      ).includes(query);
      const phoneMatches =
        phoneQuery.length > 0 &&
        String(customer.phone || "").replace(/\D/g, "").includes(phoneQuery);
      const hasOverdue = getCustomerDebtSummaries(customer).some(isDebtOverdue);
      if (query && !nameMatches && !phoneMatches) return false;
      if (filterStatus === "active") return Number(customer.debt || 0) > 0;
      if (filterStatus === "overdue") return hasOverdue;
      if (filterStatus === "paid") return Number(customer.debt || 0) <= 0;
      return true;
    });
  }, [customers, search, filterStatus]);

  const activeDebtorCount = customers.filter(
    (customer) => Number(customer.debt || 0) > 0
  ).length;
  const overdueDebtCount = customers.reduce(
    (sum, customer) =>
      sum +
      getCustomerDebtSummaries(customer).filter(isDebtOverdue).length,
    0
  );
  const summaryMonths = useMemo(() => {
    return Array.from({ length: 3 }, (_unused, index) => {
      const month = new Date(
        monthAnchor.getFullYear(),
        monthAnchor.getMonth() - 2 + index,
        1
      );
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      const transactions = customers.flatMap((customer) =>
        (customer.history || []).filter((item) =>
          String(item.date || "").startsWith(key)
        )
      );
      return {
        key,
        label: month.toLocaleDateString("uz-UZ", { month: "short" }),
        given: transactions
          .filter((item) => item.type !== "payment")
          .reduce((sum, item) => sum + Number(item.amount || 0), 0),
        paid: transactions
          .filter((item) => item.type === "payment")
          .reduce((sum, item) => sum + Number(item.amount || 0), 0),
      };
    });
  }, [customers, monthAnchor]);
  const topDebtors = useMemo(
    () =>
      customers
        .filter((customer) => Number(customer.debt || 0) > 0)
        .sort((left, right) => Number(right.debt || 0) - Number(left.debt || 0))
        .slice(0, 3),
    [customers]
  );
  const monthlyMax = Math.max(
    1,
    ...summaryMonths.flatMap((month) => [month.given, month.paid])
  );

  // Yangi qarzdorni saqlash
  const handleAddCustomer = () => {
    const cleanName = name.trim();
    const phoneDigits = normalizeUzPhoneDigits(phone);
    const cleanPhone = formatUzPhoneInput(phone);

    if (!cleanName) {
      setError("Mijoz ismini kiriting");
      return;
    }

    if (!phoneDigits) {
      setError("Telefon raqamini to‘liq kiriting (9 ta raqam)");
      return;
    }

    const duplicate = hasDuplicateUzPhone(customers, phone);

    if (duplicate) {
      setError("Bu telefon raqami oldin ro‘yxatga olingan");
      return;
    }

    addCustomer({
      name: cleanName,
      phone: cleanPhone,
    });

    setName("");
    setPhone("");
    setError("");
    setOpen(false);
  };

  const openAddDebtDialog = (event, customer) => {
    event.stopPropagation();
    setDebtCustomer(customer);
  };

  const openNewDebtSelector = () => {
    if (customers.length === 0) {
      setOpen(true);
      return;
    }
    setSelectedDebtCustomerId(String(customers[0].id));
    setDebtSelectorOpen(true);
  };

  const continueWithSelectedCustomer = () => {
    const selected = customers.find(
      (customer) => String(customer.id) === selectedDebtCustomerId
    );
    if (!selected) return;
    setDebtCustomer(selected);
    setDebtSelectorOpen(false);
  };

  const handleSaveQuickDebt = (debtData) => {
    if (!debtCustomer) return;
    const amount = parsePositiveAmount(debtData.amount);
    if (!amount) return;
    addDebt(debtCustomer.id, { ...debtData, amount });
  };

  // Tahrirlash oynasini ochish
  const openEditDialog = (event, customer) => {
    event.stopPropagation();
    setEditingCustomer(customer);
    setEditName(customer.name);
    setEditPhone(customer.phone);
    setEditError("");
  };

  // Tahrirlangan ma'lumotni saqlash
  const handleSaveEdit = () => {
    if (!editingCustomer) return;

    const cleanName = editName.trim();
    if (!cleanName) {
      setEditError("Mijoz ismini kiriting");
      return;
    }

    const phoneDigits = normalizeUzPhoneDigits(editPhone);
    if (!phoneDigits) {
      setEditError("Telefon raqamini to‘liq kiriting (9 ta raqam)");
      return;
    }

    const duplicate = hasDuplicateUzPhone(
      customers,
      editPhone,
      editingCustomer.id
    );

    if (duplicate) {
      setEditError("Bu telefon raqami boshqa mijozda mavjud");
      return;
    }

    editCustomer(editingCustomer.id, {
      name: cleanName,
      phone: formatUzPhoneInput(editPhone),
    });

    setEditingCustomer(null);
    setEditError("");
  };

  // O'chirish oynasini ochish
  const openDeleteDialog = (event, customer) => {
    event.stopPropagation();
    setDeletingCustomer(customer);
  };

  // O'chirishni tasdiqlash
  const handleConfirmDelete = () => {
    if (!deletingCustomer) return;
    deleteCustomer(deletingCustomer.id);
    setDeletingCustomer(null);
  };

  // Excel hisobotini yuklab olish
  const exportToExcel = () => {
    const summaryRows = filteredCustomers.map((customer, index) => ({
      "T/r": index + 1,
      "Qarzdor ismi": customer.name,
      "Telefon raqami": formatUzPhoneInput(customer.phone) || customer.phone,
      "Qolgan qarz (so‘m)": Number(customer.debt || 0),
      "Muddati o‘tgan qarz": getCustomerDebtSummaries(customer)
        .filter(isDebtOverdue)
        .length,
      "Yozuvlar soni": Array.isArray(customer.history)
        ? customer.history.length
        : 0,
    }));

    const historyRows = [];
    filteredCustomers.forEach((customer) => {
      const debtSummaries = getCustomerDebtSummaries(customer);
      (customer.history || []).forEach((item) => {
        const debtSummary =
          item.type === "debt"
            ? debtSummaries.find(
                (debt) => String(debt.id) === String(item.id)
              )
            : null;
        historyRows.push({
          "Sana": item.date || "",
          "Qarzdor ismi": customer.name,
          "Telefon raqami": formatUzPhoneInput(customer.phone) || customer.phone,
          "Turi": item.type === "payment" ? "To‘lov" : "Qarz",
          "Tavsif / Mahsulot": item.title || item.note || "",
          "Miqdor": item.quantity ?? "",
          "Mahsulotlar": item.type === "debt" ? JSON.stringify(item.items || []) : "",
          "Izoh": item.note || "",
          "Summa (so‘m)": Number(item.amount || 0),
          "Boshlang‘ich summa": debtSummary?.originalAmount ?? "",
          "To‘langan summa": debtSummary?.paidAmount ?? "",
          "Qoldiq": debtSummary?.remainingAmount ?? "",
          "Qaytarish sanasi": item.dueDate || "",
          "Yozuv ID": item.id,
          "Qarz yozuvi ID": item.type === "payment" ? item.debtId ?? "" : "",
        });
      });
    });

    const workbook = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(workbook, summarySheet, "Qarzdorlar");

    const historySheet = XLSX.utils.json_to_sheet(
      historyRows.length > 0
        ? historyRows
        : [
            {
              "Sana": "",
              "Qarzdor ismi": "",
              "Telefon raqami": "",
              "Turi": "",
              "Tavsif / Mahsulot": "Tarix mavjud emas",
              "Miqdor": "",
              "Summa (so‘m)": 0,
            },
          ]
    );
    XLSX.utils.book_append_sheet(
      workbook,
      historySheet,
      "Qarz va to‘lov tarixi"
    );

    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(workbook, `qora-daftar-hisobot-${today}.xlsx`);
  };

  const handleImportExcel = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const workbook = XLSX.read(reader.result, { type: "array" });
        const summarySheet = workbook.Sheets.Qarzdorlar;
        const historySheet =
          workbook.Sheets["Qarz va to‘lov tarixi"] ||
          workbook.Sheets["Qarz va to'lov tarixi"];
        if (!summarySheet && !historySheet) {
          throw new Error("Qarzdorlar yoki qarz tarixi varag‘i topilmadi");
        }
        const summaryRows = summarySheet
          ? XLSX.utils.sheet_to_json(summarySheet, { defval: "" })
          : [];
        const historyRows = historySheet
          ? XLSX.utils.sheet_to_json(historySheet, { defval: "" })
          : [];
        const result = parseDebtExcelRows(summaryRows, historyRows, customers);
        if (!result.customers.length) {
          setExcelImportMessage({
            severity: "warning",
            text: `Yangi mijoz topilmadi. Dublikatlar: ${result.duplicateCount}, noto‘g‘ri qatorlar: ${result.invalidRows}.`,
          });
        } else {
          const knownPhones = new Set(
            customers.map((customer) => normalizeUzPhoneDigits(customer.phone))
          );
          const newCustomers = result.customers.filter(
            (customer) => !knownPhones.has(normalizeUzPhoneDigits(customer.phone))
          );
          setCustomers((previous) => {
            const currentPhones = new Set(
              previous.map((customer) => normalizeUzPhoneDigits(customer.phone))
            );
            return [
              ...newCustomers.filter(
                (customer) => !currentPhones.has(normalizeUzPhoneDigits(customer.phone))
              ),
              ...previous,
            ];
          });
          setExcelImportMessage({
            severity: "success",
            text: `${newCustomers.length} ta mijoz import qilindi. Dublikatlar: ${result.duplicateCount}, noto‘g‘ri qatorlar: ${result.invalidRows}.`,
          });
        }
      } catch (error) {
        logError(error, { area: "excel-import" });
        setExcelImportMessage({
          severity: "error",
          text: error.message || "Excel faylini o‘qib bo‘lmadi.",
        });
      } finally {
        event.target.value = "";
      }
    };
    reader.onerror = () => {
      setExcelImportMessage({
        severity: "error",
        text: "Excel faylini o‘qib bo‘lmadi.",
      });
      event.target.value = "";
    };
    reader.readAsArrayBuffer(file);
  };

  // JSON zaxira nusxasini yuklab olish
  const exportBackup = () => {
    const backup = {
      project: "Qora Daftar",
      version: 2,
      createdAt: new Date().toISOString(),
      customers,
      debts: customers.flatMap((customer) =>
        getCustomerDebtSummaries(customer).map((debt) => ({
          ...debt,
          customerId: customer.id,
        }))
      ),
      customerAccounts: customerAccounts.map((account) => {
        const safeAccount = { ...account };
        delete safeAccount.passwordHash;
        delete safeAccount.password;
        return safeAccount;
      }),
      messages,
      shopName,
      adminCredentials: {
        name: adminCredentials?.name,
        login: adminCredentials?.login,
      },
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `qora-daftar-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;

    link.click();
    URL.revokeObjectURL(url);
  };

  // JSON fayldan tiklash
  const importBackup = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);

        const importedCustomers = Array.isArray(data) ? data : data.customers;

        const valid =
          Array.isArray(importedCustomers) &&
          importedCustomers.every(
            (customer) =>
              customer &&
              Number.isFinite(Number(customer.id)) &&
              typeof customer.name === "string" &&
              typeof customer.phone === "string" &&
              Number.isFinite(Number(customer.debt)) &&
              Array.isArray(customer.history)
          );

        if (!valid) {
          throw new Error("Noto‘g‘ri zaxira fayli");
        }

        const confirmed = window.confirm(
          "Hozirgi barcha ma'lumotlar import qilingan ma'lumotlar bilan almashtiriladi. Davom etasizmi?"
        );

        if (confirmed) {
          if (onRestoreBackup) {
            onRestoreBackup(data);
          } else {
            setCustomers(importedCustomers);
          }
          alert("Ma'lumotlar muvaffaqiyatli tiklandi!");
        }
      } catch (err) {
        alert("Fayl noto‘g‘ri yoki buzilgan!");
        logError(err, { area: "backup-import" });
      }

      event.target.value = "";
    };

    reader.onerror = () => {
      alert("Faylni o‘qishda xatolik yuz berdi");
      event.target.value = "";
    };

    reader.readAsText(file);
  };

  return (
    <Box sx={{ p: 0 }}>
      <Paper sx={{ p: { xs: 1.5, md: 2.5 }, mb: 2, display: { xs: "none", md: "block" } }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: { xs: "flex-start", lg: "center" },
            flexDirection: { xs: "column", lg: "row" },
            gap: 1.5,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Typography variant="h5" color="text.primary">
                Qora Daftar
              </Typography>
              <Chip size="small" color="primary" label="ADMIN" />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {authUser?.name || "Do‘kon Admini"} · {authUser?.phone || shopName}
            </Typography>
          </Box>
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: "wrap", width: { xs: "100%", lg: "auto" } }}
          >
            <Button
              variant="outlined"
              onClick={() => setDarkMode?.(!darkMode)}
              startIcon={darkMode ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
            >
              Tungi rejim
            </Button>
            <Button
              variant="outlined"
              startIcon={<BackupIcon />}
              onClick={exportBackup}
            >
              Zaxira (JSON)
            </Button>
            <Button
              component="label"
              variant="outlined"
              startIcon={<RestoreIcon />}
            >
              JSON tiklash
              <input
                hidden
                type="file"
                accept=".json,application/json"
                onChange={importBackup}
              />
            </Button>
            <Button
              component="label"
              variant="outlined"
              startIcon={<FileUploadIcon />}
            >
              Excel import
              <input
                hidden
                type="file"
                accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                onChange={handleImportExcel}
              />
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<LogoutOutlinedIcon />}
              onClick={onLogout}
            >
              Chiqish
            </Button>
          </Stack>
        </Box>
      </Paper>

      {excelImportMessage && (
        <Alert
          severity={excelImportMessage.severity}
          onClose={() => setExcelImportMessage(null)}
          sx={{ mb: 2 }}
        >
          {excelImportMessage.text}
        </Alert>
      )}
      <DueReminderBanner customers={customers} />
      <StatsCards customers={customers} />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 2fr) minmax(260px, 0.9fr)" },
          alignItems: "start",
          gap: 2,
        }}
      >
      <DebtTable
        customers={customers}
        filteredCustomers={filteredCustomers}
        activeDebtorCount={activeDebtorCount}
        overdueDebtCount={overdueDebtCount}
        filterStatus={filterStatus}
        onFilterChange={setFilterStatus}
        search={search}
        onSearchChange={setSearch}
        onAddDebt={openAddDebtDialog}
        onEditCustomer={openEditDialog}
        onDeleteCustomer={openDeleteDialog}
        onDeleteMany={deleteCustomer}
        onOpenProfile={(customer) => navigate(`/customers/${customer.id}`)}
        onAddNewDebt={openNewDebtSelector}
        onExport={exportToExcel}
      />
      <Stack
        spacing={2}
        sx={{ display: { xs: "none", md: "flex" } }}
      >
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" color="text.primary" sx={{ mb: 0.25 }}>
            Oylik hisobot
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Oxirgi 3 oy (so‘m)
          </Typography>
          <Box
            role="img"
            aria-label="Oxirgi 3 oyda berilgan va qaytgan qarzlar"
            sx={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-around",
              height: 120,
              mt: 2,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            {summaryMonths.map((month) => (
              <Box
                key={month.key}
                sx={{
                  height: "100%",
                  width: "28%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "flex-end",
                }}
              >
                <Box sx={{ display: "flex", alignItems: "flex-end", gap: 0.5, height: "100%" }}>
                  <Box
                    title={`Berilgan: ${formatMoney(month.given)}`}
                    sx={{
                      width: 14,
                      height: `${Math.max(3, (month.given / monthlyMax) * 100)}%`,
                      bgcolor: "warning.main",
                      borderRadius: "4px 4px 0 0",
                    }}
                  />
                  <Box
                    title={`Qaytgan: ${formatMoney(month.paid)}`}
                    sx={{
                      width: 14,
                      height: `${Math.max(3, (month.paid / monthlyMax) * 100)}%`,
                      bgcolor: "secondary.main",
                      borderRadius: "4px 4px 0 0",
                    }}
                  />
                </Box>
                <Typography variant="caption" sx={{ mt: 0.75, whiteSpace: "nowrap" }}>
                  {month.label}
                </Typography>
              </Box>
            ))}
          </Box>
          <Stack direction="row" spacing={1.5} sx={{ mt: 1.5 }}>
            <Typography variant="caption" color="warning.main">● Berilgan</Typography>
            <Typography variant="caption" color="secondary.main">● Qaytgan</Typography>
          </Stack>
        </Paper>
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" color="text.primary" sx={{ mb: 1 }}>
            Top qarzdorlar
          </Typography>
          {topDebtors.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              Hozircha qarzdorlar yo‘q
            </Typography>
          ) : (
            <Stack divider={<Box sx={{ borderBottom: 1, borderColor: "custom.subtleDivider" }} />}>
              {topDebtors.map((customer, index) => (
                <Box
                  key={customer.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/customers/${customer.id}`)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      navigate(`/customers/${customer.id}`);
                    }
                  }}
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 1,
                    py: 1.25,
                    cursor: "pointer",
                  }}
                >
                  <Typography variant="body2" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    {index + 1}. {customer.name}
                  </Typography>
                  <Typography variant="body2" fontWeight={700} color="warning.main" sx={{ flexShrink: 0 }}>
                    {formatMoney(customer.debt)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </Paper>
      </Stack>
      </Box>

      <Dialog
        open={debtSelectorOpen}
        onClose={() => setDebtSelectorOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Qarz qo‘shish uchun mijoz tanlang</DialogTitle>
        <DialogContent>
          <TextField
            select
            fullWidth
            label="Mijoz"
            value={selectedDebtCustomerId}
            onChange={(event) => setSelectedDebtCustomerId(event.target.value)}
            sx={{ mt: 1 }}
          >
            {customers.map((customer) => (
              <MenuItem key={customer.id} value={String(customer.id)}>
                {customer.name} · {formatUzPhoneInput(customer.phone) || customer.phone}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDebtSelectorOpen(false)}>Bekor qilish</Button>
          <Button
            variant="contained"
            color="warning"
            onClick={continueWithSelectedCustomer}
            disabled={!selectedDebtCustomerId}
          >
            Davom etish
          </Button>
        </DialogActions>
      </Dialog>

      <DebtForm
        key={`${Boolean(debtCustomer)}-${debtCustomer?.id || "none"}`}
        customer={debtCustomer}
        onClose={() => setDebtCustomer(null)}
        onSubmit={handleSaveQuickDebt}
      />

      {/* Yangi qarzdor oynasi */}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Yangi qarzdor qo‘shish</DialogTitle>

        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Yangi mijozning ma’lumotlarini kiriting.
          </Typography>

          <TextField
            fullWidth
            label="Mijoz ismi"
            placeholder="Masalan: Akmal Karimov"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            sx={{ mb: 2 }}
            autoFocus
            autoComplete="name"
          />

          <PhoneField
            label="Telefon raqami"
            value={phone}
            onChange={(value) => {
              setPhone(value);
              setError("");
            }}
          />

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setOpen(false)}>Bekor qilish</Button>

          <Button
            variant="contained"
            onClick={handleAddCustomer}
            color="secondary"
          >
            Saqlash
          </Button>
        </DialogActions>
      </Dialog>

      {/* Qarzdorni tahrirlash oynasi */}
      <Dialog
        open={Boolean(editingCustomer)}
        onClose={() => setEditingCustomer(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Qarzdorni tahrirlash</DialogTitle>

        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Mijoz ismi va telefon raqamini yangilang.
          </Typography>

          <TextField
            fullWidth
            label="Mijoz ismi"
            value={editName}
            onChange={(event) => {
              setEditName(event.target.value);
              setEditError("");
            }}
            sx={{ mb: 2 }}
            autoFocus
            autoComplete="name"
          />

          <PhoneField
            label="Telefon raqami"
            value={editPhone}
            onChange={(value) => {
              setEditPhone(value);
              setEditError("");
            }}
          />

          {editError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {editError}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setEditingCustomer(null)}>Bekor qilish</Button>

          <Button
            variant="contained"
            onClick={handleSaveEdit}
            color="secondary"
          >
            Saqlash
          </Button>
        </DialogActions>
      </Dialog>

      {/* O'chirishni tasdiqlash oynasi */}
      <Dialog
        open={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Qarzdorni o‘chirish</DialogTitle>

        <DialogContent>
          <Typography sx={{ mb: 1.5 }}>
            <strong>{deletingCustomer?.name}</strong> ni va uning barcha
            qarz/to‘lov tarixini o‘chirishni xohlaysizmi?
          </Typography>

          {Number(deletingCustomer?.debt || 0) > 0 && (
            <Alert severity="warning">
              Diqqat: bu mijozda{" "}
              <strong>{formatMoney(deletingCustomer.debt)}</strong> miqdorida
              yopilmagan qarz mavjud.
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setDeletingCustomer(null)}>Bekor qilish</Button>

          <Button
            variant="contained"
            color="error"
            onClick={handleConfirmDelete}
          >
            O‘chirish
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}