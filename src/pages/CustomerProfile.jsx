import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import {
  Box,
  Typography,
  Paper,
  Button,
  Chip,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Alert,
  Divider,
  IconButton,
  Tooltip,
} from "@mui/material";

import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PaymentsIcon from "@mui/icons-material/Payments";
import DeleteIcon from "@mui/icons-material/Delete";
import PrintIcon from "@mui/icons-material/Print";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "../utils/textHelpers";
import {
  getCustomerDebtSummaries,
  isDebtOverdue,
} from "../utils/debtUtils";

const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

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
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [debtError, setDebtError] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState("");
  const [payingDebt, setPayingDebt] = useState(null);
  const [receiptTarget, setReceiptTarget] = useState(null);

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
  const parsedNewDebt = Number(String(amount).replace(/\s/g, "")) || 0;

  const handleAddDebt = () => {
    const cleanTitle = productName.trim();
    const numericAmount = Number(String(amount).replace(/\s/g, ""));
    const numericQuantity = Number(quantity);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setDebtError("Qarz summasini kiriting");
      return;
    }

    addDebt(customer.id, {
      productName: cleanTitle || "Qo‘shimcha qarz",
      amount: numericAmount,
      quantity: numericQuantity > 0 ? numericQuantity : null,
      note: note.trim(),
      dueDate: dueDate || null,
    });

    onNotify?.(`${customer.name} hisobiga ${formatMoney(numericAmount)} qarz qo‘shildi`);
    setProductName("");
    setQuantity("");
    setAmount("");
    setNote("");
    setDueDate("");
    setDebtError("");
    setDebtOpen(false);
  };

  const handlePayment = () => {
    const numericPay = Number(String(payAmount).replace(/\s/g, ""));

    if (!Number.isFinite(numericPay) || numericPay <= 0) {
      setPayError("To‘lov summasini to‘g‘ri kiriting");
      return;
    }

    const targetDebt = payingDebt
      ? debtSummaries.find((item) => String(item.id) === String(payingDebt.id))
      : null;
    const availableAmount = targetDebt
      ? Math.min(targetDebt.remainingAmount, Number(customer.debt || 0))
      : Number(customer.debt || 0);

    if (numericPay > availableAmount) {
      setPayError("To‘lov summasi qolgan qarzdan katta bo‘lmasligi kerak");
      return;
    }

    const paymentDate = new Date().toLocaleDateString("sv-SE");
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
        title: payNote.trim() || "Qarz bo‘yicha to‘lov",
        note: payNote.trim(),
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
      setPayError("To‘lov summasini qarz yozuvlariga taqsimlab bo‘lmadi");
      return;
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
    setPayAmount("");
    setPayNote("");
    setPayError("");
    setPayOpen(false);
    setPayingDebt(null);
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

      {/* Qarz va to'lovlar tarixi */}
      <Paper elevation={0} sx={{ p: 2, borderRadius: 4 }}>
        <Typography variant="h6" color="#173c2f" sx={{ mb: 2 }}>
          Qarz va to‘lovlar tarixi
        </Typography>

        <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
          {debtSummaries.map((debt) => (
            <Paper key={debt.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
              <Stack
                direction="row"
                spacing={1}
                sx={{ justifyContent: "space-between" }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                    {debt.title || "Qarz"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Sana: {debt.date || "—"}
                    {debt.dueDate ? ` · Qaytarish: ${debt.dueDate}` : ""}
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  label={
                    debt.remainingAmount <= 0
                      ? "To‘langan"
                      : isDebtOverdue(debt)
                        ? "Muddati o‘tgan"
                        : "Faol qarz"
                  }
                  color={
                    debt.remainingAmount <= 0
                      ? "success"
                      : isDebtOverdue(debt)
                        ? "error"
                        : "warning"
                  }
                />
              </Stack>
              <Typography variant="body2" sx={{ mt: 1 }}>
                Boshlang‘ich: {formatMoney(debt.originalAmount)}
              </Typography>
              <Typography variant="body2">
                To‘langan: {formatMoney(debt.paidAmount)} · Qoldiq:{" "}
                <strong>{formatMoney(debt.remainingAmount)}</strong>
              </Typography>
              {debt.paymentHistory?.map((payment) => (
                <Typography
                  key={payment.id}
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: "block", mt: 0.5 }}
                >
                  {payment.date} · {formatMoney(payment.amount)}
                  {payment.title ? ` · ${payment.title}` : ""}
                </Typography>
              ))}
              {debt.customerAcknowledgement && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  Mijoz{" "}
                  {debt.customerAcknowledgement.confirmed
                    ? "ko‘rganini tasdiqladi"
                    : "izoh qoldirdi"}
                  {debt.customerAcknowledgement.note
                    ? `: ${debt.customerAcknowledgement.note}`
                    : ""}
                </Alert>
              )}
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                {debt.remainingAmount > 0 && (
                  <Button
                    size="small"
                    startIcon={<PaymentsIcon />}
                    onClick={() => {
                      setPayingDebt(debt);
                      setPayAmount("");
                      setPayNote("");
                      setPayError("");
                      setPayOpen(true);
                    }}
                  >
                    To‘lov qabul qilish
                  </Button>
                )}
                {!debt.isLegacyBalance && (
                  <Tooltip title="Chekni ko‘rish va chop etish">
                    <IconButton
                      size="small"
                      aria-label={`${customer.name} qarz cheki`}
                      onClick={() =>
                        setReceiptTarget({
                          debt,
                          payments: debt.paymentHistory || [],
                          printedAt: new Date().toLocaleDateString("uz-UZ"),
                        })
                      }
                    >
                      <PrintIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Stack>
            </Paper>
          ))}
          {debtSummaries.length === 0 && (
            <Typography color="text.secondary">Hozircha qarz yozuvlari yo‘q</Typography>
          )}
        </Stack>

        <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Sana</TableCell>
                <TableCell>Holat</TableCell>
                <TableCell>Mahsulot / Izoh</TableCell>
                <TableCell>Miqdor</TableCell>
                <TableCell align="right">Summa</TableCell>
                <TableCell align="right">Amal</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {(customer.history || []).map((item) => {
                const isPayment = item.type === "payment";
                const debt = isPayment
                  ? null
                  : debtSummaries.find(
                      (summary) => String(summary.id) === String(item.id)
                    );
                const debtPayments = debt?.paymentHistory || [];
                return (
                  <TableRow key={item.id}>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={
                          isPayment
                            ? "To‘lov"
                            : debt?.remainingAmount <= 0
                              ? "To‘langan"
                              : debt && isDebtOverdue(debt)
                                ? "Muddati o‘tgan"
                                : "Faol qarz"
                        }
                        sx={{
                          fontWeight: 700,
                          backgroundColor: isPayment || debt?.remainingAmount <= 0 ? "#e8f5e9" : "#fff1e6",
                          color: isPayment || debt?.remainingAmount <= 0 ? "#1e5b3d" : isDebtOverdue(debt) ? "#c62828" : "#b45309",
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography fontWeight={600}>{item.title}</Typography>
                      {item.note && (
                        <Typography variant="caption" color="text.secondary">
                          {item.note}
                        </Typography>
                      )}
                      {debt && (
                        <Stack spacing={0.5} sx={{ mt: 1 }}>
                          <Typography variant="caption" color="text.secondary">
                            Boshlang‘ich summa: {formatMoney(debt.originalAmount)}
                            {" · "}To‘langan: {formatMoney(debt.paidAmount)}
                            {" · "}Qoldiq: {formatMoney(debt.remainingAmount)}
                          </Typography>
                          {debt.dueDate && (
                            <Stack
                              direction="row"
                              spacing={0.75}
                              sx={{ alignItems: "center" }}
                            >
                              <Typography variant="caption">
                                Qaytarish sanasi: {debt.dueDate}
                              </Typography>
                              {isDebtOverdue(debt) && (
                                <Chip
                                  size="small"
                                  color="error"
                                  label="Muddati o‘tgan"
                                />
                              )}
                            </Stack>
                          )}
                          {debtPayments.map((payment) => (
                            <Typography
                              key={payment.id}
                              variant="caption"
                              color="text.secondary"
                            >
                              To‘lov: {payment.date} · {formatMoney(payment.amount)}
                              {payment.title ? ` · ${payment.title}` : ""}
                            </Typography>
                          ))}
                          {item.customerAcknowledgement && (
                            <Alert
                              severity="info"
                              sx={{ mt: 0.5, py: 0, "& .MuiAlert-message": { py: 0.5 } }}
                            >
                              Mijoz{" "}
                              {item.customerAcknowledgement.confirmed
                                ? "qarzni ko‘rganini tasdiqladi"
                                : "izoh qoldirdi"}
                              {item.customerAcknowledgement.note
                                ? `: ${item.customerAcknowledgement.note}`
                                : ""}
                              {item.customerAcknowledgement.date
                                ? ` (${item.customerAcknowledgement.date})`
                                : ""}
                            </Alert>
                          )}
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.quantity ? `${item.quantity} ta` : "—"}
                    </TableCell>
                    <TableCell align="right">
                      <Typography
                        fontWeight={700}
                        color={isPayment ? "#1e5b3d" : "#b45309"}
                      >
                        {isPayment ? "-" : "+"}
                        {formatMoney(item.amount)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack
                        direction="row"
                        spacing={0.5}
                        sx={{ justifyContent: "flex-end" }}
                      >
                        {debt && (
                          <>
                            {debt.remainingAmount > 0 && (
                              <Button
                                size="small"
                                startIcon={<PaymentsIcon />}
                                onClick={() => {
                                  setPayingDebt(debt);
                                  setPayAmount("");
                                  setPayNote("");
                                  setPayError("");
                                  setPayOpen(true);
                                }}
                              >
                                To‘lov qabul qilish
                              </Button>
                            )}
                            <Tooltip title="Chekni ko‘rish va chop etish">
                              <IconButton
                                size="small"
                                aria-label={`${customer.name} qarz cheki`}
                                onClick={() =>
                                  setReceiptTarget({
                                    debt,
                                    payments: debtPayments,
                                    printedAt: new Date().toLocaleDateString("uz-UZ"),
                                  })
                                }
                              >
                                <PrintIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                        <Tooltip title="Yozuvni o‘chirish">
                          <IconButton
                            size="small"
                            onClick={() => handleDeleteHistoryItem(item)}
                            sx={{ color: "#c62828" }}
                          >
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}

              {(!customer.history || customer.history.length === 0) && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    Hozircha yozuvlar yo‘q
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      {/* Yangi qarz qo'shish oynasi */}
      <Dialog
        open={debtOpen}
        onClose={() => setDebtOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Yangi qarz qo‘shish</DialogTitle>

        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Eski qarzi: <strong>{formatMoney(customer.debt)}</strong>
            {parsedNewDebt > 0 && (
              <>
                <br />
                Qo‘shilgandan keyin:{" "}
                <strong>
                  {formatMoney(Number(customer.debt || 0) + parsedNewDebt)}
                </strong>
              </>
            )}
          </Alert>

          <TextField
            fullWidth
            type="number"
            label="Qarz summasi (so‘m)"
            placeholder="Masalan: 120000"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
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
            value={note}
            onChange={(event) => setNote(event.target.value)}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            type="date"
            label="Qaytarish sanasi (ixtiyoriy)"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
          />

          {debtError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {debtError}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setDebtOpen(false)}>Bekor qilish</Button>
          <Button
            variant="contained"
            onClick={handleAddDebt}
            sx={{
              bgcolor: "#b45309",
              "&:hover": { bgcolor: "#92400e" },
            }}
          >
            Qarzga qo‘shish
          </Button>
        </DialogActions>
      </Dialog>

      {/* To'lov qabul qilish oynasi */}
      <Dialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>
          {payingDebt
            ? `To‘lov qabul qilish — ${payingDebt.title}`
            : "To‘lov qabul qilish"}
        </DialogTitle>

        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {payingDebt ? "Qarz qoldig‘i: " : "Joriy qarz: "}
            <strong>
              {formatMoney(
                payingDebt
                  ? debtSummaries.find(
                      (debt) => String(debt.id) === String(payingDebt.id)
                    )?.remainingAmount || 0
                  : customer.debt
              )}
            </strong>
          </Typography>

          <TextField
            fullWidth
            type="number"
            label="To‘lov summasi (so‘m)"
            placeholder="Masalan: 100000"
            value={payAmount}
            onChange={(event) => {
              setPayAmount(event.target.value);
              setPayError("");
            }}
            sx={{ mb: 2 }}
            autoFocus
          />

          <Button
            size="small"
            onClick={() => {
              const targetDebt = payingDebt
                ? debtSummaries.find(
                    (debt) => String(debt.id) === String(payingDebt.id)
                  )
                : null;
              setPayAmount(String(targetDebt?.remainingAmount || customer.debt));
              setPayError("");
            }}
            sx={{ mb: 2 }}
          >
            To‘liq yopish (
            {formatMoney(
              payingDebt
                ? debtSummaries.find(
                    (debt) => String(debt.id) === String(payingDebt.id)
                  )?.remainingAmount || 0
                : customer.debt
            )}
            )
          </Button>

          <TextField
            fullWidth
            label="Izoh (ixtiyoriy)"
            placeholder="Masalan: Naqd pul berdi"
            value={payNote}
            onChange={(event) => setPayNote(event.target.value)}
          />

          {payError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {payError}
            </Alert>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setPayOpen(false)}>Bekor qilish</Button>
          <Button
            variant="contained"
            onClick={handlePayment}
            sx={{
              bgcolor: "#1e5b3d",
              "&:hover": { bgcolor: "#17462f" },
            }}
          >
            Tasdiqlash
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(receiptTarget)}
        onClose={() => setReceiptTarget(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle fontWeight={800}>Chek / ma’lumotnoma</DialogTitle>
        <DialogContent>
          <Paper
            className="receipt-print"
            variant="outlined"
            sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}
          >
            <Typography variant="h5" fontWeight={800} color="#173c2f">
              {shopName}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              Qarzdor: {customer.name} · {formatUzPhoneInput(customer.phone) || customer.phone}
            </Typography>
            <Divider sx={{ my: 2 }} />
            {receiptTarget?.debt ? (
              <>
                <Typography variant="h6" fontWeight={700}>
                  {receiptTarget.debt.title || "Qarz"}
                </Typography>
                <Typography sx={{ mt: 1 }}>
                  Sana: {receiptTarget.debt.date || "—"}
                  {receiptTarget.debt.dueDate
                    ? ` · Qaytarish sanasi: ${receiptTarget.debt.dueDate}`
                    : ""}
                </Typography>
                <Typography sx={{ mt: 1 }}>
                  Boshlang‘ich summa: {formatMoney(receiptTarget.debt.originalAmount)}
                </Typography>
                <Typography>
                  To‘langan: {formatMoney(receiptTarget.debt.paidAmount)}
                </Typography>
                <Typography fontWeight={800}>
                  Qoldiq: {formatMoney(receiptTarget.debt.remainingAmount)}
                </Typography>
                {receiptTarget.payments?.length > 0 && (
                  <>
                    <Divider sx={{ my: 2 }} />
                    <Typography fontWeight={700}>To‘lovlar tarixi</Typography>
                    {receiptTarget.payments.map((payment) => (
                      <Typography key={payment.id} variant="body2" sx={{ mt: 0.75 }}>
                        {payment.date} · {formatMoney(payment.amount)}
                        {payment.title ? ` · ${payment.title}` : ""}
                      </Typography>
                    ))}
                  </>
                )}
              </>
            ) : (
              <>
                <Typography variant="h6" fontWeight={700}>
                  Umumiy hisob-kitob
                </Typography>
                <Typography sx={{ mt: 1 }}>
                  Jami qarz qoldig‘i: {formatMoney(customer.debt)}
                </Typography>
                <Typography>
                  Jami to‘langan: {formatMoney(
                    (customer.history || [])
                      .filter((entry) => entry.type === "payment")
                      .reduce((sum, entry) => sum + Number(entry.amount || 0), 0)
                  )}
                </Typography>
                <Divider sx={{ my: 2 }} />
                {debtSummaries.map((debt) => (
                  <Box key={debt.id} sx={{ mb: 1.25 }}>
                    <Typography fontWeight={700}>
                      {debt.title || "Qarz"}
                    </Typography>
                    <Typography variant="body2">
                      Boshlang‘ich: {formatMoney(debt.originalAmount)} ·
                      {" "}To‘langan: {formatMoney(debt.paidAmount)} ·
                      {" "}Qoldiq: {formatMoney(debt.remainingAmount)}
                    </Typography>
                  </Box>
                ))}
              </>
            )}
            <Divider sx={{ my: 2 }} />
            <Typography variant="caption" color="text.secondary">
              Chop etilgan sana: {receiptTarget?.printedAt}
            </Typography>
          </Paper>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setReceiptTarget(null)}>Yopish</Button>
          <Button
            variant="contained"
            startIcon={<PrintIcon />}
            onClick={() => window.print()}
            sx={{ bgcolor: "#1e5b3d" }}
          >
            Chop etish
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}