import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as XLSX from "xlsx";

import {
  Box,
  Typography,
  Paper,
  TextField,
  InputAdornment,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Stack,
} from "@mui/material";

import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import BackupIcon from "@mui/icons-material/Backup";
import RestoreIcon from "@mui/icons-material/Restore";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import PhoneField from "../components/PhoneField";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
  hasDuplicateUzPhone,
  normalizeUzPhoneDigits,
} from "../utils/textHelpers";
import {
  getCustomerDebtSummaries,
  getCustomerTotalPaid,
  isDebtOverdue,
  normalizeSearchText,
} from "../utils/debtUtils";

const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

export default function Dashboard({
  customers,
  setCustomers,
  addCustomer,
  editCustomer,
  deleteCustomer,
  onRestoreBackup,
}) {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");

  // Yangi qarzdor oynasi
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  // Tezkor qarz qo'shish oynasi
  const [debtCustomer, setDebtCustomer] = useState(null);
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");
  const [debtError, setDebtError] = useState("");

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

  const totalDebt = customers.reduce(
    (sum, customer) => sum + Number(customer.debt || 0),
    0
  );
  const totalPaid = customers.reduce(
    (sum, customer) => sum + getCustomerTotalPaid(customer),
    0
  );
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

  // Tezkor qarz qo'shish oynasini ochish
  const openAddDebtDialog = (event, customer) => {
    event.stopPropagation();
    setDebtCustomer(customer);
    setProductName("");
    setQuantity("");
    setDebtAmount("");
    setDebtNote("");
    setDebtDueDate("");
    setDebtError("");
  };

  // Eski qarz ustiga yangi qarzni qo'shish (faqat summa majburiy)
  const handleSaveQuickDebt = () => {
    if (!debtCustomer) return;

    const cleanProduct = productName.trim();
    const numericAmount = Number(String(debtAmount).replace(/\s/g, ""));
    const numericQuantity = Number(quantity);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setDebtError("Qarz summasini kiriting");
      return;
    }

    const newDebtRecord = {
      id: Date.now(),
      type: "debt",
      title: cleanProduct || "Qo‘shimcha qarz",
      amount: numericAmount,
      originalAmount: numericAmount,
      paidAmount: 0,
      remainingAmount: numericAmount,
      status: "active",
      quantity: numericQuantity > 0 ? numericQuantity : null,
      note: debtNote.trim(),
      dueDate: debtDueDate || null,
      date: new Date().toLocaleDateString("sv-SE"),
    };

    setCustomers((previous) =>
      previous.map((customer) =>
        customer.id === debtCustomer.id
          ? {
              ...customer,
              debt: Number(customer.debt || 0) + numericAmount,
              history: [newDebtRecord, ...(customer.history || [])],
            }
          : customer
      )
    );

    setDebtCustomer(null);
    setDebtError("");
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
      customerAccounts: JSON.parse(
        localStorage.getItem("qora-daftar-customer-accounts") || "[]"
      ),
      messages: JSON.parse(
        localStorage.getItem("qora-daftar-direct-chats") || "[]"
      ),
      shopName: localStorage.getItem("qora-daftar-shop-name") || "Qora Daftar",
      adminCredentials: JSON.parse(
        localStorage.getItem("qora-daftar-admin-creds") || "null"
      ),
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

  const parsedPreviewAmount = Number(String(debtAmount).replace(/\s/g, "")) || 0;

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

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            md: "repeat(4, minmax(0, 1fr))",
          },
          gap: 1.5,
          mb: 3,
        }}
      >
        {[
          { label: "Jami aktiv qarz", value: formatMoney(totalDebt), color: "#b45309" },
          { label: "Jami to‘langan", value: formatMoney(totalPaid), color: "#1e5b3d" },
          { label: "Faol qarzdorlar", value: `${activeDebtorCount} ta`, color: "#173c2f" },
          { label: "Muddati o‘tgan qarzlar", value: `${overdueDebtCount} ta`, color: "#c62828" },
        ].map((stat) => (
          <Paper key={stat.label} elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3 }}>
            <Typography variant="body2" color="text.secondary">
              {stat.label}
            </Typography>
            <Typography
              fontWeight={800}
              color={stat.color}
              sx={{ mt: 0.75, fontSize: { xs: "1rem", sm: "1.25rem" }, overflowWrap: "anywhere" }}
            >
              {stat.value}
            </Typography>
          </Paper>
        ))}
      </Box>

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
      </Paper>

      {/* Qarzdorlar jadvali */}
      <Paper elevation={0} sx={{ p: 2, borderRadius: 4 }}>
        <Stack
          direction="row"
          spacing={1}
          useFlexGap
          sx={{ flexWrap: "wrap", mb: 2 }}
        >
          {[
            ["all", "Barchasi", customers.length],
            ["active", "Faol qarzlar", activeDebtorCount],
            ["overdue", "Muddati o‘tganlar", overdueDebtCount],
            ["paid", "To‘langanlar", customers.length - activeDebtorCount],
          ].map(([value, label, count]) => (
            <Button
              key={value}
              size="small"
              variant={filterStatus === value ? "contained" : "outlined"}
              onClick={() => setFilterStatus(value)}
              sx={{
                borderRadius: 2.5,
                borderColor: value === "overdue" ? "#c62828" : "#1e5b3d",
                color:
                  filterStatus === value
                    ? "white"
                    : value === "overdue"
                      ? "#c62828"
                      : "#1e5b3d",
                bgcolor:
                  filterStatus === value
                    ? value === "overdue"
                      ? "#c62828"
                      : "#173c2f"
                    : "transparent",
                "&:hover": {
                  bgcolor: filterStatus === value ? "#17462f" : "#f0f7f3",
                },
              }}
            >
              {label} ({count})
            </Button>
          ))}
        </Stack>

        <TextField
          fullWidth
          placeholder="Ism (lotin/kirill) yoki telefon bo‘yicha qidiring..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{
            mb: 2,
            "& .MuiInputBase-root": {
              minHeight: { xs: 56, sm: 58, md: 60 },
              borderRadius: 3,
            },
            "& .MuiInputBase-input": {
              px: 1,
              py: { xs: 1.6, sm: 1.8 },
              fontSize: { xs: "0.95rem", sm: "1rem" },
              fontWeight: 500,
            },
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            },
          }}
        />

        <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
          {filteredCustomers.map((customer) => (
            <Paper
              key={customer.id}
              variant="outlined"
              sx={{
                p: 1.5,
                borderRadius: 3,
                borderColor: "#e1e9e4",
              }}
            >
              {getCustomerDebtSummaries(customer).some(isDebtOverdue) && (
                <Chip
                  label="Muddati o‘tgan"
                  size="small"
                  color="error"
                  sx={{ mb: 1, fontWeight: 700 }}
                />
              )}
              <Stack
                direction="row"
                spacing={1}
                sx={{
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700} sx={{ overflowWrap: "anywhere" }}>
                    {customer.name}
                  </Typography>
                  <Typography
                    component="a"
                    href={`tel:${extractUzLocalDigits(customer.phone)}`}
                    color="text.secondary"
                    sx={{
                      display: "inline-block",
                      mt: 0.5,
                      fontSize: "0.9rem",
                      textDecoration: "none",
                      "&:hover": { textDecoration: "underline" },
                    }}
                  >
                    {formatUzPhoneInput(customer.phone) || customer.phone}
                  </Typography>
                </Box>
                <Chip
                  label={formatMoney(customer.debt)}
                  size="small"
                  sx={{
                    flexShrink: 0,
                    maxWidth: "48%",
                    fontWeight: 700,
                    bgcolor: Number(customer.debt) > 0 ? "#fff1e6" : "#e8f5e9",
                    color: Number(customer.debt) > 0 ? "#b45309" : "#1e5b3d",
                    "& .MuiChip-label": {
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    },
                  }}
                />
              </Stack>

              <Stack
                direction="row"
                spacing={0.5}
                sx={{
                  alignItems: "center",
                  mt: 1.25,
                  pt: 1,
                  borderTop: "1px solid #edf1ee",
                }}
              >
                <Button
                  size="small"
                  variant="contained"
                  onClick={(event) => openAddDebtDialog(event, customer)}
                  sx={{
                    flexGrow: 1,
                    bgcolor: "#b45309",
                    borderRadius: 2,
                    fontWeight: 700,
                    textTransform: "none",
                    "&:hover": { bgcolor: "#92400e" },
                  }}
                >
                  + Qarz qo‘shish
                </Button>
                <Tooltip title="Tahrirlash">
                  <IconButton
                    aria-label={`${customer.name} ma’lumotlarini tahrirlash`}
                    onClick={(event) => openEditDialog(event, customer)}
                    sx={{ color: "#1e5b3d" }}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="O‘chirish">
                  <IconButton
                    aria-label={`${customer.name}ni o‘chirish`}
                    onClick={(event) => openDeleteDialog(event, customer)}
                    sx={{ color: "#c62828" }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Profilni ochish">
                  <IconButton
                    aria-label={`${customer.name} profilini ochish`}
                    onClick={() => navigate(`/customers/${customer.id}`)}
                    sx={{ color: "#789087" }}
                  >
                    <ArrowForwardIosIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Paper>
          ))}
          {filteredCustomers.length === 0 && (
            <Typography color="text.secondary" textAlign="center" sx={{ py: 3 }}>
              Qarzdor topilmadi
            </Typography>
          )}
        </Stack>

        <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Qarzdor</TableCell>
                <TableCell>Telefon</TableCell>
                <TableCell>Qolgan qarz</TableCell>
                <TableCell align="right">Amallar</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredCustomers.map((customer) => {
                const hasOverdue = getCustomerDebtSummaries(customer).some(
                  isDebtOverdue
                );
                return (
                <TableRow
                  key={customer.id}
                  hover
                  onClick={() => navigate(`/customers/${customer.id}`)}
                  sx={{
                    cursor: "pointer",
                    "&:hover": {
                      backgroundColor: "#f0f7f3",
                    },
                  }}
                >
                  <TableCell>
                    <Typography fontWeight={700}>{customer.name}</Typography>
                  </TableCell>

                  <TableCell>
                    {formatUzPhoneInput(customer.phone) || customer.phone}
                  </TableCell>

                  <TableCell>
                    <Stack
                      direction="row"
                      spacing={1}
                      useFlexGap
                      sx={{ flexWrap: "wrap" }}
                    >
                      <Chip
                        label={formatMoney(customer.debt)}
                        sx={{
                          fontWeight: 700,
                          backgroundColor:
                            Number(customer.debt) > 0 ? "#fff1e6" : "#e8f5e9",
                          color:
                            Number(customer.debt) > 0 ? "#b45309" : "#1e5b3d",
                        }}
                      />
                      {hasOverdue && (
                        <Chip size="small" label="Muddati o‘tgan" color="error" />
                      )}
                    </Stack>
                  </TableCell>

                  <TableCell
                    align="right"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <Stack
                      direction="row"
                      spacing={0.8}
                      sx={{
                        justifyContent: "flex-end",
                        alignItems: "center",
                      }}
                    >
                      <Button
                        size="small"
                        variant="contained"
                        onClick={(event) => openAddDebtDialog(event, customer)}
                        sx={{
                          bgcolor: "#b45309",
                          borderRadius: 2,
                          fontWeight: 700,
                          textTransform: "none",
                          px: 1.5,
                          "&:hover": { bgcolor: "#92400e" },
                        }}
                      >
                        + Qarz qo‘shish
                      </Button>

                      <Tooltip title="Tahrirlash">
                        <IconButton
                          size="small"
                          onClick={(event) => openEditDialog(event, customer)}
                          sx={{ color: "#1e5b3d" }}
                        >
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip title="O‘chirish">
                        <IconButton
                          size="small"
                          onClick={(event) => openDeleteDialog(event, customer)}
                          sx={{ color: "#c62828" }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>

                      <Tooltip title="Profil">
                        <IconButton
                          size="small"
                          onClick={() => navigate(`/customers/${customer.id}`)}
                        >
                          <ArrowForwardIosIcon
                            sx={{ fontSize: 15, color: "#789087" }}
                          />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
                );
              })}

              {filteredCustomers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    Qarzdor topilmadi
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Tezkor qarz qo'shish oynasi */}
      <Dialog
        open={Boolean(debtCustomer)}
        onClose={() => setDebtCustomer(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          Qarz qo‘shish — {debtCustomer?.name}
        </DialogTitle>

        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Eski qarzi: <strong>{formatMoney(debtCustomer?.debt || 0)}</strong>
            {parsedPreviewAmount > 0 && (
              <>
                <br />
                Yangi jami qarz:{" "}
                <strong>
                  {formatMoney(
                    Number(debtCustomer?.debt || 0) + parsedPreviewAmount
                  )}
                </strong>
              </>
            )}
          </Alert>

          <TextField
            fullWidth
            type="number"
            label="Qarz summasi (so‘m)"
            placeholder="Masalan: 150000"
            value={debtAmount}
            onChange={(event) => {
              setDebtAmount(event.target.value);
              setDebtError("");
            }}
            sx={{ mb: 2 }}
            autoFocus
          />

          <TextField
            fullWidth
            label="Mahsulot nomi (ixtiyoriy)"
            placeholder="Yozmasangiz ham bo‘ladi"
            value={productName}
            onChange={(event) => setProductName(event.target.value)}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            type="number"
            label="Miqdori (ixtiyoriy)"
            placeholder="Yozmasangiz ham bo‘ladi"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            sx={{ mb: 2 }}
            slotProps={{ htmlInput: { min: 1 } }}
          />

          <TextField
            fullWidth
            label="Izoh (ixtiyoriy)"
            placeholder="Yozmasangiz ham bo‘ladi"
            value={debtNote}
            onChange={(event) => setDebtNote(event.target.value)}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            type="date"
            label="Qaytarish sanasi (ixtiyoriy)"
            value={debtDueDate}
            onChange={(event) => setDebtDueDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />

          {debtError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {debtError}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setDebtCustomer(null)}>Bekor qilish</Button>

          <Button
            variant="contained"
            onClick={handleSaveQuickDebt}
            sx={{
              bgcolor: "#b45309",
              "&:hover": { bgcolor: "#92400e" },
            }}
          >
            Qarzga qo‘shish
          </Button>
        </DialogActions>
      </Dialog>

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