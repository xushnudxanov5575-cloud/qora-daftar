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
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "../utils/textHelpers";

const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

export default function CustomerProfile({
  customers,
  setCustomers,
  addDebt,
  messages = [],
  onSendMessage,
  onNotify,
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
  const [debtError, setDebtError] = useState("");

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payError, setPayError] = useState("");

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
    });

    onNotify?.(`${customer.name} hisobiga ${formatMoney(numericAmount)} qarz qo‘shildi`);
    setProductName("");
    setQuantity("");
    setAmount("");
    setNote("");
    setDebtError("");
    setDebtOpen(false);
  };

  const handlePayment = () => {
    const numericPay = Number(String(payAmount).replace(/\s/g, ""));

    if (!Number.isFinite(numericPay) || numericPay <= 0) {
      setPayError("To‘lov summasini to‘g‘ri kiriting");
      return;
    }

    if (numericPay > Number(customer.debt || 0)) {
      setPayError("To‘lov summasi mavjud qarzdan katta bo‘lmasligi kerak");
      return;
    }

    const newPayment = {
      id: Date.now(),
      type: "payment",
      title: payNote.trim() || "Qisman to‘lov",
      amount: numericPay,
      date: new Date().toLocaleDateString("sv-SE"),
    };

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) =>
        item.id === customer.id
          ? {
              ...item,
              debt: Number(item.debt || 0) - numericPay,
              history: [newPayment, ...(item.history || [])],
            }
          : item
      )
    );

    onNotify?.(`${customer.name} dan ${formatMoney(numericPay)} to‘lov qabul qilindi`);
    setPayAmount("");
    setPayNote("");
    setPayError("");
    setPayOpen(false);
  };

  // Tarixdagi yozuvni o'chirish va qarz balansini qayta hisoblash
  const handleDeleteHistoryItem = (historyItem) => {
    const amt = Number(historyItem.amount || 0);
    const isPayment = historyItem.type === "payment";

    setCustomers((previousCustomers) =>
      previousCustomers.map((item) => {
        if (item.id !== customer.id) return item;
        const nextHistory = (item.history || []).filter(
          (h) => h.id !== historyItem.id
        );
        const adjustedDebt = isPayment
          ? Number(item.debt || 0) + amt
          : Math.max(0, Number(item.debt || 0) - amt);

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

          <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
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
              onClick={() => setPayOpen(true)}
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

        <TableContainer>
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
                return (
                  <TableRow key={item.id}>
                    <TableCell>{item.date}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={isPayment ? "To‘lov" : "Qarz"}
                        sx={{
                          fontWeight: 700,
                          backgroundColor: isPayment ? "#e8f5e9" : "#fff1e6",
                          color: isPayment ? "#1e5b3d" : "#b45309",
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
                      <Tooltip title="Yozuvni o‘chirish">
                        <IconButton
                          size="small"
                          onClick={() => handleDeleteHistoryItem(item)}
                          sx={{ color: "#c62828" }}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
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
            inputProps={{ min: 1 }}
          />

          <TextField
            fullWidth
            label="Izoh (ixtiyoriy)"
            placeholder="Yozmasangiz ham bo‘ladi"
            value={note}
            onChange={(event) => setNote(event.target.value)}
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
        <DialogTitle fontWeight={800}>To‘lov qabul qilish</DialogTitle>

        <DialogContent>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Joriy qarz: <strong>{formatMoney(customer.debt)}</strong>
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
              setPayAmount(String(customer.debt));
              setPayError("");
            }}
            sx={{ mb: 2 }}
          >
            To‘liq yopish ({formatMoney(customer.debt)})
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
    </Box>
  );
}