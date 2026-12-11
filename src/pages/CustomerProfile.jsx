import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  Box,
  Typography,
  Paper,
  Button,
  Stack,
  TextField,
  Alert,
  Divider,
} from "@mui/material";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PaymentsIcon from "@mui/icons-material/Payments";
import PrintIcon from "@mui/icons-material/Print";
import DebtForm from "../components/DebtForm";
import HistoryDialog from "../components/HistoryDialog";
import PaymentDialog from "../components/PaymentDialog";
import ReceiptDialog from "../components/ReceiptDialog";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "../utils/textHelpers";
import {
  getCustomerDebtSummaries,
} from "../utils/debtUtils";
import { formatMoney, getTodayISODate } from "../utils/formatters";

export default function CustomerProfile({
  customers,
  setCustomers,
  addDebt,
  messages = [],
  onSendMessage,
  onNotify,
  shopName = "Qora Daftar",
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

  if (!customer) {
    return (
      <Box sx={{ p: { xs: 2, md: 4 } }}>
        <Button
          startIcon={<ArrowBackIcon />}
          onClick={() => navigate("/profiles")}
          sx={{ mb: 2 }}
        >
          Profillarga qaytish
        </Button>
        <Alert severity="warning">Qarzdor profili topilmadi.</Alert>
      </Box>
    );
  }

  const debtSummaries = getCustomerDebtSummaries(customer);
  const handleAddDebt = (debtData) => {
    addDebt(customer.id, debtData);
    onNotify?.(
      `${customer.name} hisobiga ${formatMoney(debtData.amount)} qarz qo‘shildi`
    );
  };

  const handlePayment = (numericPay, paymentNote) => {
    const targetDebt = payingDebt
      ? debtSummaries.find((item) => String(item.id) === String(payingDebt.id))
      : null;
    const availableAmount = targetDebt
      ? Math.min(targetDebt.remainingAmount, Number(customer.debt || 0))
      : Number(customer.debt || 0);

    if (numericPay > availableAmount) {
      return "To‘lov summasi qolgan qarzdan katta bo‘lmasligi kerak";
    }

    const paymentDate = getTodayISODate();
    const paymentEntries = [];
    const paidByDebt = new Map();
    const remainingByDebt = new Map();
    let remainingPayment = numericPay;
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
              debt: Number(item.debt || 0) - numericPay,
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

    onNotify?.(`${customer.name} dan ${formatMoney(numericPay)} to‘lov qabul qilindi`);
    setPayOpen(false);
    setPayingDebt(null);
    return null;
  };

  // Tarixdagi yozuvni o'chirish va qarz balansini qayta hisoblash
  const handleDeleteHistoryItem = (historyItem) => {
    const amt = Number(historyItem.amount || 0);
    const isPayment = historyItem.type === "payment";
    const deletedDebt = isPayment
      ? null
      : debtSummaries.find(
          (debt) => String(debt.id) === String(historyItem.id)
        );
    const debtAmountToRemove = deletedDebt?.remainingAmount ?? amt;

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) => {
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
      })
    );

    onNotify?.("Tarix yozuvi o‘chirildi va balans yangilandi");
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

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1020 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate("/profiles")}
        sx={{ mb: 2, color: "#173c2f", fontWeight: 700 }}
      >
        Profillarga qaytish
      </Button>

      <Paper
        elevation={0}
        sx={{
          p: 3,
          mb: 3,
          borderRadius: 4,
          background: "linear-gradient(135deg, #173c2f, #2f7255)",
          color: "white",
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

            <Typography sx={{ mt: 2, color: "rgba(255,255,255,0.75)" }}>
              Jami qolgan qarzi
            </Typography>
            <Typography variant="h4" fontWeight={800}>
              {formatMoney(customer.debt)}
            </Typography>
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
                bgcolor: "#b45309",
                borderRadius: 3,
                px: 2.5,
                py: 1.3,
                "&:hover": { bgcolor: "#92400e" },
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
                bgcolor: "#ffffff",
                color: "#173c2f",
                borderRadius: 3,
                px: 2.5,
                py: 1.3,
                "&:hover": { bgcolor: "#e8f5e9" },
              }}
            >
              To‘lov qabul qilish
            </Button>

            <Button
              variant="outlined"
              startIcon={<PrintIcon />}
              onClick={() =>
                setReceiptTarget({
                  customer: true,
                  printedAt: new Date().toLocaleDateString("uz-UZ"),
                })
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
          </Stack>
        </Box>
      </Paper>

      {/* Profil ichida Admin va Mijoz o'rtasidagi chat */}
      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" color="#173c2f" sx={{ mb: 0.5 }}>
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
            bgcolor: "#fafcfb",
            border: "1px solid #e2eae6",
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
                  bgcolor: isAdmin ? "#1e5b3d" : "white",
                  color: isAdmin ? "white" : "#173c2f",
                  border: isAdmin ? "none" : "1px solid #d9e4de",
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
            sx={{
              bgcolor: "#1e5b3d",
              px: 3,
              borderRadius: 2.5,
              "&:hover": { bgcolor: "#17462f" },
            }}
          >
            Yuborish
          </Button>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 2, borderRadius: 4 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ justifyContent: "space-between", alignItems: { sm: "center" } }}>
          <Box>
            <Typography variant="h6" color="#173c2f">Qarz va to‘lovlar tarixi</Typography>
            <Typography variant="body2" color="text.secondary">Har bir qarz va to‘lov yozuvlarini ko‘ring.</Typography>
          </Box>
          <Button variant="outlined" onClick={() => setHistoryOpen(true)} sx={{ borderColor: "#1e5b3d", color: "#1e5b3d" }}>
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
        onReceipt={(debt) => setReceiptTarget({ debt, payments: debt.paymentHistory || [], printedAt: new Date().toLocaleDateString("uz-UZ") })}
        onDelete={handleDeleteHistoryItem}
      />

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
    </Box>
  );
}