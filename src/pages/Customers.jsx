import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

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
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import PhoneField from "../components/PhoneField";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
  hasDuplicateUzPhone,
  normalizeUzPhoneDigits,
} from "../utils/textHelpers";
import {
  getCustomerDebtTotals,
  getCustomerDebtSummaries,
  isDebtOverdue,
  normalizeSearchText,
} from "../utils/debtUtils";
import { formatMoney } from "../utils/formatters";
import { parsePositiveAmount } from "../utils/validation";

export default function Customers({
  customers,
  addCustomer,
  addDebt,
  editCustomer,
  deleteCustomer,
}) {
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all"); // all | active | paid

  // Yangi qarzdor oynasi
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  // Tezkor qarz qo'shish oynasi
  const [debtCustomer, setDebtCustomer] = useState(null);
  const [debtAmount, setDebtAmount] = useState("");
  const [productName, setProductName] = useState("");
  const [debtDueDate, setDebtDueDate] = useState("");
  const [debtError, setDebtError] = useState("");

  // Tahrirlash oynasi
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editError, setEditError] = useState("");

  // O'chirish oynasi
  const [deletingCustomer, setDeletingCustomer] = useState(null);

  const filteredCustomers = useMemo(() => {
    return customers.filter((customer) => {
      const query = normalizeSearchText(search);
      const phoneQuery = search.replace(/\D/g, "");
      const matchesSearch =
        !query ||
        normalizeSearchText(`${customer.name} ${customer.phone}`).includes(query) ||
        (phoneQuery.length > 0 &&
          String(customer.phone || "").replace(/\D/g, "").includes(phoneQuery));

      if (!matchesSearch) return false;
      if (filterStatus === "active") return Number(customer.debt || 0) > 0;
      if (filterStatus === "overdue") {
        return getCustomerDebtSummaries(customer).some(isDebtOverdue);
      }
      if (filterStatus === "paid") return Number(customer.debt || 0) === 0;
      return true;
    });
  }, [customers, search, filterStatus]);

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

    addCustomer({ name: cleanName, phone: cleanPhone });
    setName("");
    setPhone("");
    setError("");
    setOpen(false);
  };

  const handleSaveQuickDebt = () => {
    if (!debtCustomer) return;
    const numericAmount = parsePositiveAmount(debtAmount);

    if (!numericAmount) {
      setDebtError("Qarz summasi 1 dan 1 trillion so‘mgacha bo‘lgan butun son bo‘lsin");
      return;
    }
    if (!parsePositiveAmount(Number(debtCustomer.debt || 0) + numericAmount)) {
      setDebtError("Mijozning jami qarzi 1 trillion so‘mdan oshmasligi kerak");
      return;
    }

    const productTitle = productName.trim() || "Qo‘shimcha qarz";
    addDebt(debtCustomer.id, {
      amount: numericAmount,
      productName: productTitle,
      quantity: 1,
      items: [
        {
          name: productTitle,
          quantity: 1,
          unitPrice: numericAmount,
          total: numericAmount,
        },
      ],
      dueDate: debtDueDate || null,
    });

    setDebtCustomer(null);
    setDebtAmount("");
    setProductName("");
    setDebtDueDate("");
    setDebtError("");
  };

  const handleSaveEdit = () => {
    if (!editingCustomer) return;
    const cleanName = editName.trim();
    const phoneDigits = normalizeUzPhoneDigits(editPhone);
    const cleanPhone = formatUzPhoneInput(editPhone);

    if (!cleanName) {
      setEditError("Mijoz ismini kiriting");
      return;
    }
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

    editCustomer(editingCustomer.id, { name: cleanName, phone: cleanPhone });
    setEditingCustomer(null);
    setEditError("");
  };

  return (
    <Box sx={{ p: 0 }}>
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
          <Typography variant="h4" color="text.primary">
            Qarzdorlar ro‘yxati
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Jami {customers.length} ta mijoz
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<PersonAddIcon />}
          onClick={() => setOpen(true)}
          sx={{
            bgcolor: "secondary.main",
            borderRadius: 3,
            fontWeight: 700,
            px: 2.5,
            py: 1.3,
          }}
        >
          Yangi qarzdor
        </Button>
      </Box>

      {/* Filtr tugmalari */}
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ mb: 2.5, flexWrap: "wrap" }}
      >
        <Button
          variant={filterStatus === "all" ? "contained" : "outlined"}
          onClick={() => setFilterStatus("all")}
          sx={{
            borderRadius: 3,
            bgcolor: filterStatus === "all" ? "primary.main" : "transparent",
            borderColor: "primary.main",
            color: filterStatus === "all" ? "primary.contrastText" : "primary.main",
          }}
        >
          Barchasi ({customers.length})
        </Button>

        <Button
          variant={filterStatus === "active" ? "contained" : "outlined"}
          onClick={() => setFilterStatus("active")}
          sx={{
            borderRadius: 3,
            bgcolor: filterStatus === "active" ? "warning.main" : "transparent",
            borderColor: "warning.main",
            color: filterStatus === "active" ? "warning.contrastText" : "warning.main",
          }}
        >
          Qarzi borlar (
          {customers.filter((c) => Number(c.debt || 0) > 0).length})
        </Button>

        <Button
          variant={filterStatus === "overdue" ? "contained" : "outlined"}
          onClick={() => setFilterStatus("overdue")}
          sx={{
            borderRadius: 3,
            bgcolor: filterStatus === "overdue" ? "error.main" : "transparent",
            borderColor: "error.main",
            color: filterStatus === "overdue" ? "error.contrastText" : "error.main",
          }}
        >
          Muddati o‘tganlar (
          {customers.reduce(
            (sum, customer) =>
              sum + getCustomerDebtSummaries(customer).filter(isDebtOverdue).length,
            0
          )}
          )
        </Button>

        <Button
          variant={filterStatus === "paid" ? "contained" : "outlined"}
          onClick={() => setFilterStatus("paid")}
          sx={{
            borderRadius: 3,
            bgcolor: filterStatus === "paid" ? "secondary.main" : "transparent",
            borderColor: "secondary.main",
            color: filterStatus === "paid" ? "secondary.contrastText" : "secondary.main",
          }}
        >
          Qarzini yopganlar (
          {customers.filter((c) => Number(c.debt || 0) === 0).length})
        </Button>
      </Stack>

      <Paper elevation={0} sx={{ p: 2, borderRadius: 4 }}>
        <TextField
          fullWidth
          placeholder="Ism (lotin/kirill) yoki telefon bo‘yicha qidiring..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ mb: 2 }}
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
          {filteredCustomers.map((customer) => {
            const totals = getCustomerDebtTotals(customer);
            return (
              <Paper
                key={customer.id}
                variant="outlined"
                sx={{ p: 1.5, borderColor: "divider" }}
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
                  sx={{ justifyContent: "space-between" }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography fontWeight={700} sx={{ overflowWrap: "anywhere" }}>
                      {customer.name}
                    </Typography>
                    <Typography
                      component="a"
                      href={`tel:${extractUzLocalDigits(customer.phone)}`}
                      color="text.secondary"
                      sx={{ display: "inline-block", mt: 0.5, textDecoration: "none" }}
                    >
                      {formatUzPhoneInput(customer.phone) || customer.phone}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={formatMoney(totals.remaining)}
                    aria-label={`Qolgan qarz: ${formatMoney(totals.remaining)}`}
                    sx={{
                      flexShrink: 0,
                      maxWidth: "48%",
                      fontWeight: 700,
                      bgcolor: totals.remaining > 0 ? "warning.light" : "success.light",
                      color: totals.remaining > 0 ? "warning.main" : "success.dark",
                    }}
                  />
                </Stack>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 0.75 }}
                >
                  Jami: {formatMoney(totals.totalGiven)} · To‘langan:{" "}
                  {formatMoney(totals.totalPaid)}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block" }}
                >
                  {(customer.history || []).length} ta tarix yozuvi
                </Typography>
                <Stack
                  direction="row"
                  spacing={0.5}
                  sx={{
                    alignItems: "center",
                    mt: 1,
                    pt: 1,
                    borderTop: 1,
                    borderColor: "custom.subtleDivider",
                  }}
                >
                  <Button
                    size="small"
                    variant="contained"
                    onClick={() => {
                      setDebtCustomer(customer);
                      setDebtAmount("");
                      setProductName("");
                      setDebtDueDate("");
                      setDebtError("");
                    }}
                    sx={{
                      flexGrow: 1,
                      bgcolor: "warning.main",
                      borderRadius: 2,
                      fontWeight: 700,
                      textTransform: "none",
                    }}
                  >
                    + Qarz
                  </Button>
                  <Tooltip title="Tahrirlash">
                    <IconButton
                      aria-label={`${customer.name} ma’lumotlarini tahrirlash`}
                      onClick={() => {
                        setEditingCustomer(customer);
                        setEditName(customer.name);
                        setEditPhone(customer.phone);
                        setEditError("");
                      }}
                      color="secondary"
                    >
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="O‘chirish">
                    <IconButton
                      aria-label={`${customer.name}ni o‘chirish`}
                      onClick={() => setDeletingCustomer(customer)}
                      color="error"
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <IconButton
                    aria-label={`${customer.name} profilini ochish`}
                    onClick={() => navigate(`/customers/${customer.id}`)}
                  >
                    <ArrowForwardIosIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </Stack>
              </Paper>
            );
          })}
          {filteredCustomers.length === 0 && (
            <Typography color="text.secondary" textAlign="center" sx={{ py: 3 }}>
              Ma’lumot topilmadi
            </Typography>
          )}
        </Stack>

        <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Qarzdor</TableCell>
                <TableCell>Telefon</TableCell>
                <TableCell>Yozuvlar</TableCell>
                <TableCell>Jami qarz</TableCell>
                <TableCell>To‘langan</TableCell>
                <TableCell>Qolgan qarz</TableCell>
                <TableCell align="right">Amallar</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredCustomers.map((customer) => {
                const totals = getCustomerDebtTotals(customer);
                return (
                  <TableRow
                    key={customer.id}
                    hover
                    onClick={() => navigate(`/customers/${customer.id}`)}
                    sx={{ cursor: "pointer", "&:hover": { bgcolor: "action.hover" } }}
                  >
                    <TableCell>
                      <Typography fontWeight={700}>{customer.name}</Typography>
                    </TableCell>
                    <TableCell>
                      {formatUzPhoneInput(customer.phone) || customer.phone}
                    </TableCell>
                    <TableCell>{(customer.history || []).length} ta</TableCell>
                    <TableCell>{formatMoney(totals.totalGiven)}</TableCell>
                    <TableCell>{formatMoney(totals.totalPaid)}</TableCell>
                    <TableCell>
                      <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{ flexWrap: "wrap" }}
                      >
                        <Chip
                          label={formatMoney(totals.remaining)}
                          sx={{
                            fontWeight: 700,
                            bgcolor:
                              totals.remaining > 0 ? "warning.light" : "success.light",
                            color:
                              totals.remaining > 0 ? "warning.main" : "success.dark",
                          }}
                        />
                        {getCustomerDebtSummaries(customer).some(isDebtOverdue) && (
                          <Chip size="small" label="Muddati o‘tgan" color="error" />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell
                      align="right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Stack
                        direction="row"
                        spacing={0.8}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => {
                            setDebtCustomer(customer);
                            setDebtAmount("");
                            setProductName("");
                            setDebtDueDate("");
                            setDebtError("");
                          }}
                          sx={{
                            bgcolor: "warning.main",
                            borderRadius: 2,
                            fontWeight: 700,
                            textTransform: "none",
                          }}
                        >
                          + Qarz
                        </Button>

                        <Tooltip title="Tahrirlash">
                          <IconButton
                            size="small"
                            onClick={() => {
                              setEditingCustomer(customer);
                              setEditName(customer.name);
                              setEditPhone(customer.phone);
                              setEditError("");
                            }}
                            color="secondary"
                          >
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>

                        <Tooltip title="O‘chirish">
                          <IconButton
                            size="small"
                            onClick={() => setDeletingCustomer(customer)}
                            color="error"
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>

                        <IconButton
                          size="small"
                          onClick={() => navigate(`/customers/${customer.id}`)}
                        >
                          <ArrowForwardIosIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}

              {filteredCustomers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    Ma’lumot topilmadi
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Tezkor qarz oynasi */}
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
          <TextField
            fullWidth
            type="number"
            label="Qarz summasi (so‘m)"
            value={debtAmount}
            onChange={(e) => {
              setDebtAmount(e.target.value);
              setDebtError("");
            }}
            sx={{ mt: 1, mb: 2 }}
            autoFocus
            slotProps={{
              htmlInput: {
                inputMode: "numeric",
                min: 1,
                step: 1,
                autoComplete: "off",
              },
            }}
          />
          <TextField
            fullWidth
            type="date"
            label="Qaytarish sanasi (ixtiyoriy)"
            value={debtDueDate}
            onChange={(e) => setDebtDueDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            label="Mahsulot nomi (ixtiyoriy)"
            placeholder="Yozmasangiz ham bo‘ladi"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            autoComplete="off"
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
            color="warning"
          >
            Saqlash
          </Button>
        </DialogActions>
      </Dialog>

      {/* Yangi qarzdor oynasi */}
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={800}>Yangi qarzdor qo‘shish</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Mijoz ismi"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
            }}
            sx={{ mt: 1, mb: 2 }}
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

      {/* Tahrirlash oynasi */}
      <Dialog
        open={Boolean(editingCustomer)}
        onClose={() => setEditingCustomer(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Qarzdorni tahrirlash</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Mijoz ismi"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            sx={{ mt: 1, mb: 2 }}
            autoComplete="name"
          />
          <PhoneField
            label="Telefon raqami"
            value={editPhone}
            onChange={setEditPhone}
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

      {/* O'chirish oynasi */}
      <Dialog
        open={Boolean(deletingCustomer)}
        onClose={() => setDeletingCustomer(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Qarzdorni o‘chirish</DialogTitle>
        <DialogContent>
          <Typography>
            <strong>{deletingCustomer?.name}</strong> ni o‘chirishni
            tasdiqlaysizmi?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setDeletingCustomer(null)}>Bekor qilish</Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              deleteCustomer(deletingCustomer.id);
              setDeletingCustomer(null);
            }}
          >
            O‘chirish
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}