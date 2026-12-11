import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";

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
} from "@mui/material";

import PersonAddIcon from "@mui/icons-material/PersonAdd";
import BackupIcon from "@mui/icons-material/Backup";
import RestoreIcon from "@mui/icons-material/Restore";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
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
import { formatMoney, getTodayISODate } from "../utils/formatters";
import { parsePositiveAmount } from "../utils/validation";

export default function Dashboard({
  customers,
  setCustomers,
  addCustomer,
  editCustomer,
  deleteCustomer,
  onRestoreBackup,
  customerAccounts = [],
  messages = [],
  shopName = "Qora Daftar",
  adminCredentials,
}) {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");

  // Yangi qarzdor oynasi
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  const [debtCustomer, setDebtCustomer] = useState(null);

  // Tahrirlash oynasi
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");

  // O'chirishni tasdiqlash oynasi
  const [deletingCustomer, setDeletingCustomer] = useState(null);
  const [filterStatus, setFilterStatus] = useState("all");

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

  const handleSaveQuickDebt = (debtData) => {
    if (!debtCustomer) return;
    const amount = parsePositiveAmount(debtData.amount);
    if (!amount) return;
    const newDebtRecord = {
      id: Date.now(),
      type: "debt",
      title: debtData.productName,
      amount,
      originalAmount: amount,
      paidAmount: 0,
      remainingAmount: amount,
      status: "active",
      quantity: debtData.quantity,
      note: debtData.note,
      dueDate: debtData.dueDate,
      date: getTodayISODate(),
    };

    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === debtCustomer.id
          ? {
              ...customer,
              debt: Number(customer.debt || 0) + amount,
              history: [newDebtRecord, ...(customer.history || [])],
            }
          : customer
      )
    );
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
          "Summa (so‘m)": Number(item.amount || 0),
          "Boshlang‘ich summa": debtSummary?.originalAmount ?? "",
          "To‘langan summa": debtSummary?.paidAmount ?? "",
          "Qoldiq": debtSummary?.remainingAmount ?? "",
          "Qaytarish sanasi": item.dueDate || "",
          "Qarz yozuvi ID": item.debtId ?? "",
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
        const { passwordHash, password, ...safeAccount } = account;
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
        console.error(err);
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
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight={800} color="#173c2f">
            Bosh sahifa
          </Typography>

          <Typography color="text.secondary" sx={{ mt: 1 }}>
            Do‘koningizdagi qarzdorlar va qarzlar holati
          </Typography>
        </Box>

        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          sx={{ flexWrap: "wrap" }}
        >
          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={exportToExcel}
            sx={{
              borderColor: "#1e5b3d",
              color: "#1e5b3d",
              borderRadius: 3,
              fontWeight: 700,
              px: 2,
              py: 1.25,
            }}
          >
            Excel eksport
          </Button>

          <Button
            variant="contained"
            startIcon={<PersonAddIcon />}
            onClick={() => setOpen(true)}
            sx={{
              bgcolor: "#1e5b3d",
              borderRadius: 3,
              fontWeight: 700,
              px: 2.5,
              py: 1.3,
              "&:hover": { bgcolor: "#17462f" },
            }}
          >
            Qarzdor qo‘shish
          </Button>
        </Stack>
      </Box>

      <DueReminderBanner customers={customers} />
      <StatsCards customers={customers} />

      {/* Zaxira nusxasi */}
      <Paper elevation={0} sx={{ p: 2, mb: 3, borderRadius: 4 }}>
        <Typography fontWeight={800} color="#173c2f" sx={{ mb: 1.5 }}>
          Ma’lumotlar xavfsizligi
        </Typography>

        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          sx={{ flexWrap: "wrap" }}
        >
          <Button
            variant="outlined"
            startIcon={<BackupIcon />}
            onClick={exportBackup}
            sx={{
              borderColor: "#1e5b3d",
              color: "#1e5b3d",
              borderRadius: 3,
              fontWeight: 700,
            }}
          >
            Zaxira nusxasini olish
          </Button>

          <Button
            component="label"
            variant="outlined"
            startIcon={<RestoreIcon />}
            sx={{
              borderColor: "#1e5b3d",
              color: "#1e5b3d",
              borderRadius: 3,
              fontWeight: 700,
            }}
          >
            Zaxiradan tiklash
            <input
              hidden
              type="file"
              accept=".json,application/json"
              onChange={importBackup}
            />
          </Button>
        </Stack>

        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 1.5 }}
        >
          Zaxira faylida barcha qarzdorlar, qarzlar va to‘lovlar tarixi saqlanadi.
        </Typography>
        <Alert severity="info" sx={{ mt: 1.5 }}>
          Admin va mijoz parollarining xeshlari xavfsizlik uchun zaxiraga kiritilmaydi.
        </Alert>
      </Paper>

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
        onDeleteMany={(customerIds) =>
          customerIds.forEach((id) => {
            const customer = customers.find(
              (item) => String(item.id) === String(id)
            );
            if (customer) deleteCustomer(customer.id);
          })
        }
        onOpenProfile={(customer) => navigate(`/customers/${customer.id}`)}
      />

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
            sx={{
              bgcolor: "#1e5b3d",
              "&:hover": { bgcolor: "#17462f" },
            }}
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
            sx={{
              bgcolor: "#1e5b3d",
              "&:hover": { bgcolor: "#17462f" },
            }}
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