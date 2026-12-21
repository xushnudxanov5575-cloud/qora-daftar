import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  Box,
  Typography,
  Paper,
  Button,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Divider,
  Snackbar,
  Chip,
} from "@mui/material";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PaymentsIcon from "@mui/icons-material/Payments";
import PrintIcon from "@mui/icons-material/Print";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import SendIcon from "@mui/icons-material/Send";
import DebtForm from "../components/DebtForm";
import HistoryDialog from "../components/HistoryDialog";
import PaymentDialog from "../components/PaymentDialog";
import ReceiptDialog from "../components/ReceiptDialog";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "../utils/textHelpers";
import {
  getCustomerDebtTotals,
  getCustomerDebtSummaries,
} from "../utils/debtUtils";
import { formatMoney, getTodayISODate } from "../utils/formatters";
import { validatePaymentAmount } from "../utils/validation";
import { logActivity } from "../utils/auditLog";
import { logError } from "../utils/logger.js";
import { getTrustRating } from "../utils/businessUtils";

function getLedgerSignature(customer) {
  return JSON.stringify({
    debt: Number(customer?.debt || 0),
    history: (customer?.history || []).map((entry) => [
      String(entry.id),
      entry.type,
      Number(entry.amount || 0),
      entry.date || "",
      entry.debtId == null ? null : String(entry.debtId),
    ]),
  });
}

export default function CustomerProfile({
  customers,
  setCustomers,
  addDebt,
  messages = [],
  onSendMessage,
  onMarkThreadRead,
  onNotify,
  shopName = "Qora Daftar",
  actorName = "Admin",
  trustRules,
}) {
  const { id } = useParams();
  const navigate = useNavigate();
  const chatEndRef = useRef(null);

  const customer = customers.find((item) => String(item.id) === String(id));

  const [debtOpen, setDebtOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [payingDebt, setPayingDebt] = useState(null);
  const [receiptTarget, setReceiptTarget] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deletingHistoryItem, setDeletingHistoryItem] = useState(null);
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  const [undoSnackbarOpen, setUndoSnackbarOpen] = useState(false);
  const [undoSnackbarKey, setUndoSnackbarKey] = useState(0);

  const [chatText, setChatText] = useState("");

  const threadMessages = useMemo(() => {
    if (!customer) return [];
    const digits = extractUzLocalDigits(customer.phone);
    return messages.filter(
      (m) =>
        String(m.customerId) === String(customer.id) ||
        (digits && String(m.customerPhoneDigits) === digits)
    );
  }, [customer, messages]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threadMessages.length]);

  useEffect(() => {
    if (customer?.id) onMarkThreadRead?.(customer.id, "admin");
  }, [customer?.id, onMarkThreadRead]);

  if (!customer) {
    return (
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate("/customers")}
          sx={{ mb: 2 }}
        >
          Mijozlar ro‘yxatiga qaytish
        </Button>
        <Alert severity="warning">Qarzdor profili topilmadi.</Alert>
      </Box>
    );
  }

  const debtSummaries = getCustomerDebtSummaries(customer);
  const debtTotals = getCustomerDebtTotals(customer);
  const today = getTodayISODate();
  const overdueDebts = debtSummaries.filter(
    (debt) =>
      debt.remainingAmount > 0 &&
      debt.dueDate &&
      String(debt.dueDate) < today
  );
  const overdueDays = overdueDebts.reduce((maximum, debt) => {
    const due = new Date(`${debt.dueDate}T12:00:00`);
    const now = new Date(`${today}T12:00:00`);
    if (!Number.isFinite(due.getTime())) return maximum;
    return Math.max(
      maximum,
      Math.floor((now.getTime() - due.getTime()) / (24 * 60 * 60 * 1000))
    );
  }, 0);
  const trustRating = getTrustRating({
    overdueCount: overdueDebts.length,
    overdueDays,
    rules: trustRules,
  });
  const handleAddDebt = (debtData) => {
    const added = addDebt(customer.id, debtData);
    if (added === false) return;
    onNotify?.(
      `${customer.name} hisobiga ${formatMoney(debtData.amount)} qarz qo‘shildi`
    );
  };

  const handlePayment = (numericPay, paymentNote, paymentMethod = "cash") => {
    const targetDebt = payingDebt
      ? debtSummaries.find((item) => String(item.id) === String(payingDebt.id))
      : null;
    const availableAmount = targetDebt
      ? Math.min(targetDebt.remainingAmount, Number(customer.debt || 0))
      : Number(customer.debt || 0);
    const validation = validatePaymentAmount(numericPay, availableAmount);
    if (!validation.success) return validation.error;
    const safeAmount = validation.amount;

    const paymentDate = getTodayISODate();
    const paymentEntries = [];
    const paidByDebt = new Map();
    const remainingByDebt = new Map();
    let remainingPayment = safeAmount;
    const paymentTargets = targetDebt ? [targetDebt] : debtSummaries;

    paymentTargets.forEach((debt) => {
      if (remainingPayment <= 0) return;
      const part = Math.min(debt.remainingAmount, remainingPayment);
      if (part <= 0) return;
      paymentEntries.push({
        id: Date.now() + Math.random(),
        type: "payment",
        title: paymentNote.trim() || "Qarz bo‘yicha to‘lov",
        note: paymentNote.trim(),
        amount: part,
        date: paymentDate,
        debtId: debt.id,
        paymentMethod,
      });
      if (!debt.isLegacyBalance) {
        paidByDebt.set(
          String(debt.id),
          Number(debt.paidAmount || 0) + part
        );
        remainingByDebt.set(String(debt.id), debt.remainingAmount - part);
      }
      remainingPayment -= part;
    });

    if (remainingPayment > 0) {
      return "To‘lov summasini qarz yozuvlariga taqsimlab bo‘lmadi";
    }

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) =>
        item.id === customer.id
          ? {
              ...item,
              debt: Number(item.debt || 0) - safeAmount,
              history: [
                ...paymentEntries,
                ...(item.history || []).map((historyItem) =>
                  paidByDebt.has(String(historyItem.id))
                    ? {
                        ...historyItem,
                        originalAmount:
                          historyItem.originalAmount ?? historyItem.amount,
                        paidAmount: paidByDebt.get(String(historyItem.id)),
                        remainingAmount: remainingByDebt.get(
                          String(historyItem.id)
                        ),
                        status:
                          remainingByDebt.get(String(historyItem.id)) <= 0
                            ? "paid"
                            : "active",
                      }
                    : historyItem
                ),
              ],
            }
          : item
      )
    );

    onNotify?.(`${customer.name} dan ${formatMoney(safeAmount)} to‘lov qabul qilindi`);
    void logActivity(
      "To‘lov qabul qilindi",
      { customerName: customer.name, amount: safeAmount, paymentMethod },
      actorName
    );
    setPayOpen(false);
    setPayingDebt(null);
    return null;
  };

  // Tarixdagi yozuvni o'chirish va qarz balansini qayta hisoblash
  const deleteHistoryItem = (historyItem) => {
    const amt = Number(historyItem.amount || 0);
    const isPayment = historyItem.type === "payment";
    const originalHistory = customer.history || [];
    const removedHistoryItems = originalHistory
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) =>
        historyItem.type === "debt"
          ? String(entry.id) === String(historyItem.id) ||
            (entry.type === "payment" &&
              String(entry.debtId) === String(historyItem.id))
          : String(entry.id) === String(historyItem.id)
      );
    const deletedDebt = isPayment
      ? null
      : debtSummaries.find(
          (debt) => String(debt.id) === String(historyItem.id)
        );
    const debtAmountToRemove = deletedDebt?.remainingAmount ?? amt;

    const updatedCustomers = customers.map((item) => {
        if (item.id !== customer.id) return item;
        const filteredHistory = (item.history || []).filter(
          (historyItem.type === "debt"
            ? (h) =>
                h.id !== historyItem.id &&
                !(h.type === "payment" &&
                  String(h.debtId) === String(historyItem.id))
            : (h) => h.id !== historyItem.id)
        );
        const nextHistory =
          isPayment && historyItem.debtId != null
            ? filteredHistory.map((entry) =>
                entry.type === "debt" &&
                String(entry.id) === String(historyItem.debtId)
                  ? {
                      ...entry,
                      paidAmount: Math.max(
                        0,
                        Number(entry.paidAmount || 0) - amt
                      ),
                      remainingAmount: Math.min(
                        Number(entry.originalAmount ?? entry.amount) || 0,
                        Number(entry.remainingAmount ?? entry.amount) + amt
                      ),
                      status: "active",
                    }
                  : entry
              )
            : filteredHistory;
        const adjustedDebt = isPayment
          ? Number(item.debt || 0) + amt
          : Math.max(0, Number(item.debt || 0) - debtAmountToRemove);

        return {
          ...item,
          debt: adjustedDebt,
          history: nextHistory,
        };
      });

    const updatedCustomer = updatedCustomers.find(
      (item) => String(item.id) === String(customer.id)
    );
    setUndoSnapshot({
      customerId: customer.id,
      debtChange: isPayment ? -amt : debtAmountToRemove,
      removedHistoryItems,
      expectedSignature: getLedgerSignature(updatedCustomer),
    });
    setUndoSnackbarKey(Date.now());
    setUndoSnackbarOpen(true);
    setCustomers(updatedCustomers);
    onNotify?.("Tarix yozuvi o‘chirildi va balans yangilandi");
    void logActivity(
      "Qarz yoki to‘lov yozuvi o‘chirildi",
      {
        customerName: customer.name,
        recordType: historyItem.type || "debt",
        amount: amt,
      },
      actorName
    );
  };

  const handleDeleteHistoryItem = (historyItem) => {
    setDeletingHistoryItem(historyItem);
  };

  const handleUndoDelete = () => {
    if (!undoSnapshot) return;
    const currentCustomer = customers.find(
      (item) => String(item.id) === String(undoSnapshot.customerId)
    );
    if (
      !currentCustomer ||
      getLedgerSignature(currentCustomer) !== undoSnapshot.expectedSignature
    ) {
      onNotify?.("Bekor qilib bo‘lmadi: mijoz hisobi o‘chirilgandan keyin o‘zgargan", "warning");
      setUndoSnapshot(null);
      setUndoSnackbarOpen(false);
      void logActivity(
        "Qarz yoki to‘lov o‘chirilishi bekor qilindi",
        { customerName: currentCustomer.name },
        actorName
      );
      return;
    }

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) => {
        if (String(item.id) !== String(undoSnapshot.customerId)) return item;
        const history = [...(item.history || [])];
        const existingIds = new Set(history.map((entry) => `${entry.type}:${entry.id}`));
        undoSnapshot.removedHistoryItems
          .slice()
          .sort((a, b) => a.index - b.index)
          .forEach(({ entry, index }) => {
            const entryKey = `${entry.type}:${entry.id}`;
            if (existingIds.has(entryKey)) return;
            history.splice(Math.min(index, history.length), 0, entry);
            existingIds.add(entryKey);
          });
        return {
          ...item,
          debt: Math.max(0, Number(item.debt || 0) + undoSnapshot.debtChange),
          history,
        };
      })
    );
    setUndoSnapshot(null);
    setUndoSnackbarOpen(false);
  };

  const handleSendAdminMessage = () => {
    const clean = chatText.trim();
    if (!clean || !onSendMessage) return;

    onSendMessage({
      customerId: customer.id,
      customerPhone: customer.phone,
      customerName: customer.name,
      sender: "admin",
      text: clean,
    });
    setChatText("");
  };

  const createReceiptTarget = (target) => ({
    ...target,
    receiptNumber: `QD-${Date.now().toString(36).toUpperCase()}`,
    printedAt: new Date().toLocaleString("uz-UZ"),
  });

  const reminderText = `Assalomu alaykum, ${customer.name}! ${shopName} do‘konidagi qolgan qarzingiz: ${formatMoney(customer.debt)}. Iltimos, to‘lovni amalga oshiring.`;

  const handleCopyReminder = async () => {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Bu brauzerda matn nusxalash qo‘llab-quvvatlanmaydi");
      }
      await navigator.clipboard.writeText(reminderText);
      onNotify?.("Eslatma matni nusxalandi");
    } catch (error) {
      logError(error, { area: "customer-reminder-copy" });
      onNotify?.("Eslatmani nusxalab bo‘lmadi. Brauzer ruxsatini tekshiring.", "error");
    }
  };

  const handleOpenTelegram = () => {
    const url = `https://t.me/share/url?url=&text=${encodeURIComponent(reminderText)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <Box sx={{ p: 0, maxWidth: 1232 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/customers")}
        sx={{ mb: 2, color: "text.primary", fontWeight: 700 }}
      >
        Mijozlar ro‘yxatiga qaytish
      </Button>

      <Paper
        elevation={0}
        sx={{
          p: { xs: 1.75, md: 2.5 },
          mb: 2,
          bgcolor: "primary.main",
          borderColor: "primary.main",
          color: "primary.contrastText",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="h4" fontWeight={800}>
              {customer.name}
            </Typography>
            <Typography sx={{ mt: 0.5, color: "rgba(255,255,255,0.85)" }}>
              {formatUzPhoneInput(customer.phone) || customer.phone}
            </Typography>
            <Chip
              size="small"
              label={`Ishonch: ${trustRating}`}
              color={
                trustRating === "Xavfli"
                  ? "error"
                  : trustRating === "Diqqat"
                    ? "warning"
                    : "success"
              }
              sx={{ mt: 1.25, fontWeight: 800 }}
            />

            <Typography sx={{ mt: 2, color: "rgba(255,255,255,0.75)" }}>
              Jami qolgan qarzi
            </Typography>
            <Typography variant="h4" fontWeight={800}>
              {formatMoney(debtTotals.remaining)}
            </Typography>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={{ xs: 0.5, sm: 2 }}
              useFlexGap
              sx={{ mt: 1.5, flexWrap: "wrap" }}
            >
              <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.85)" }}>
                Jami qarz: {formatMoney(debtTotals.totalGiven)}
              </Typography>
              <Typography variant="body2" sx={{ color: "rgba(255,255,255,0.85)" }}>
                To‘langan: {formatMoney(debtTotals.totalPaid)}
              </Typography>
            </Stack>
          </Box>

          <Stack
            direction="row"
            spacing={1.5}
            useFlexGap
            sx={{ flexWrap: "wrap" }}
          >
            <Button
              variant="contained"
              onClick={() => setDebtOpen(true)}
              sx={{
                bgcolor: "warning.main",
              }}
            >
              + Yangi qarz qo‘shish
            </Button>

            <Button
              variant="contained"
              startIcon={<PaymentsIcon />}
              disabled={Number(customer.debt || 0) <= 0}
              onClick={() => {
                setPayingDebt(null);
                setPayOpen(true);
              }}
              sx={{
                bgcolor: "background.paper",
                color: "primary.main",
              }}
            >
              To‘lov qabul qilish
            </Button>

            <Button
              variant="outlined"
              startIcon={<PrintIcon />}
              onClick={() =>
                setReceiptTarget(createReceiptTarget({ customer: true }))
              }
              sx={{
                color: "white",
                borderColor: "rgba(255,255,255,0.7)",
                borderRadius: 3,
                "&:hover": { borderColor: "white", bgcolor: "rgba(255,255,255,0.1)" },
              }}
            >
              Chek
            </Button>
            <Button
              variant="outlined"
              startIcon={<ContentCopyIcon />}
              onClick={handleCopyReminder}
              sx={{
                color: "white",
                borderColor: "rgba(255,255,255,0.7)",
                borderRadius: 3,
              }}
            >
              Eslatmani nusxalash
            </Button>
            <Button
              variant="outlined"
              startIcon={<SendIcon />}
              onClick={handleOpenTelegram}
              sx={{
                color: "white",
                borderColor: "rgba(255,255,255,0.7)",
                borderRadius: 3,
              }}
            >
              Telegram
            </Button>
          </Stack>
        </Box>
      </Paper>

      {/* Profil ichida Admin va Mijoz o'rtasidagi chat */}
      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" color="text.primary" sx={{ mb: 0.5 }}>
          {customer.name} bilan chat
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Xabarlar mijozning shaxsiy kabinetida ko‘rinadi, mijoz javoblari esa
          shu yerda aks etadi.
        </Typography>

        <Divider sx={{ mb: 2 }} />

        <Box
          sx={{
            maxHeight: 280,
            overflowY: "auto",
            p: 2,
            mb: 2,
            borderRadius: 3,
            bgcolor: "background.default",
            border: 1,
            borderColor: "divider",
            display: "flex",
            flexDirection: "column",
            gap: 1.2,
          }}
        >
          {threadMessages.map((msg) => {
            const isAdmin = msg.sender === "admin";
            return (
              <Box
                key={msg.id}
                sx={{
                  alignSelf: isAdmin ? "flex-end" : "flex-start",
                  maxWidth: "80%",
                  px: 2,
                  py: 1.2,
                  borderRadius: 3,
                  bgcolor: isAdmin ? "secondary.main" : "background.paper",
                  color: isAdmin ? "common.white" : "text.primary",
                  border: 1,
                  borderColor: isAdmin ? "secondary.main" : "divider",
                }}
              >
                <Typography
                  variant="caption"
                  sx={{ opacity: 0.75, fontWeight: 700 }}
                >
                  {isAdmin ? "Siz (Admin)" : customer.name}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.3 }}>
                  {msg.text}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    textAlign: "right",
                    opacity: 0.65,
                    mt: 0.3,
                  }}
                >
                  {msg.time}
                </Typography>
              </Box>
            );
          })}

          {threadMessages.length === 0 && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ textAlign: "center", py: 3 }}
            >
              Hozircha yozishmalar yo‘q. {customer.name} ga birinchi xabarni
              yozing.
            </Typography>
          )}
          <div ref={chatEndRef} />
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField
            fullWidth
            placeholder={`${customer.name} ga xabar yozing...`}
            value={chatText}
            onChange={(e) => setChatText(e.target.value)}
            autoComplete="off"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSendAdminMessage();
              }
            }}
          />
          <Button
            variant="contained"
            onClick={handleSendAdminMessage}
            color="secondary"
          >
            Yuborish
          </Button>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 2, borderRadius: 4 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
          <Box>
            <Typography variant="h6" color="text.primary">Qarz va to‘lovlar tarixi</Typography>
            <Typography variant="body2" color="text.secondary">Har bir qarz va to‘lov yozuvlarini ko‘ring.</Typography>
          </Box>
          <Button variant="outlined" onClick={() => setHistoryOpen(true)} color="primary">
            Tarixni ko‘rish
          </Button>
        </Stack>
      </Paper>
      <HistoryDialog
        open={historyOpen}
        customer={customer}
        debtSummaries={debtSummaries}
        onClose={() => setHistoryOpen(false)}
        onPayment={(debt) => { setPayingDebt(debt); setPayOpen(true); }}
        onReceipt={(debt) =>
          setReceiptTarget(
            createReceiptTarget({
              debt,
              payments: debt.paymentHistory || [],
            })
          )
        }
        onDelete={handleDeleteHistoryItem}
      />
      <Dialog
        open={Boolean(deletingHistoryItem)}
        onClose={() => setDeletingHistoryItem(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Tarix yozuvini o‘chirish</DialogTitle>
        <DialogContent>
          <Typography>
            “{deletingHistoryItem?.title || (deletingHistoryItem?.type === "payment" ? "To‘lov" : "Qarz")}”
            yozuvini o‘chirishni tasdiqlaysizmi?
          </Typography>
          <Alert severity="warning" sx={{ mt: 2 }}>
            Qarz qoldig‘i va unga bog‘liq to‘lovlar qayta hisoblanadi.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDeletingHistoryItem(null)}>
            Bekor qilish
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              deleteHistoryItem(deletingHistoryItem);
              setDeletingHistoryItem(null);
            }}
          >
            O‘chirish
          </Button>
        </DialogActions>
      </Dialog>

      <DebtForm
        key={String(debtOpen) + "-" + customer.id}
        customer={debtOpen ? customer : null}
        onClose={() => setDebtOpen(false)}
        onSubmit={handleAddDebt}
      />

      <PaymentDialog
        key={`${payOpen}-${payingDebt?.id || "all"}`}
        open={payOpen}
        debtTitle={payingDebt?.title}
        remainingAmount={payingDebt
          ? debtSummaries.find((debt) => String(debt.id) === String(payingDebt.id))?.remainingAmount || 0
          : Number(customer.debt || 0)}
        onClose={() => { setPayOpen(false); setPayingDebt(null); }}
        onSubmit={handlePayment}
      />
      <ReceiptDialog
        open={Boolean(receiptTarget)}
        target={receiptTarget}
        customer={customer}
        shopName={shopName}
        debtSummaries={debtSummaries}
        totalPaid={(customer.history || []).filter((entry) => entry.type === "payment").reduce((sum, entry) => sum + Number(entry.amount || 0), 0)}
        onClose={() => setReceiptTarget(null)}
      />
      <Snackbar
        key={undoSnackbarKey}
        open={undoSnackbarOpen}
        autoHideDuration={5000}
        onClose={() => {
          setUndoSnackbarOpen(false);
          setUndoSnapshot(null);
        }}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert
          severity="info"
          variant="filled"
          action={
            <Button color="inherit" size="small" onClick={handleUndoDelete}>
              Bekor qilish
            </Button>
          }
        >
          Yozuv o‘chirildi
        </Alert>
      </Snackbar>
    </Box>
  );
}