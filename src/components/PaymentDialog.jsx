import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";

import { formatMoney } from "../utils/formatters";

export default function PaymentDialog({
  open,
  debtTitle,
  remainingAmount,
  onClose,
  onSubmit,
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const numericAmount = Number(String(amount).replace(/\s/g, ""));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("To‘lov summasini to‘g‘ri kiriting");
      return;
    }

    const submitError = onSubmit(numericAmount, note);
    if (submitError) setError(submitError);
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle fontWeight={800}>
        {debtTitle ? `To‘lov qabul qilish — ${debtTitle}` : "To‘lov qabul qilish"}
      </DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {debtTitle ? "Qarz qoldig‘i: " : "Joriy qarz: "}
          <strong>{formatMoney(remainingAmount)}</strong>
        </Typography>
        <TextField
          fullWidth
          type="number"
          label="To‘lov summasi (so‘m)"
          placeholder="Masalan: 100000"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setError("");
          }}
          sx={{ mb: 2 }}
          autoFocus
        />
        <Button
          size="small"
          onClick={() => {
            setAmount(String(remainingAmount));
            setError("");
          }}
          sx={{ mb: 2 }}
        >
          To‘liq yopish ({formatMoney(remainingAmount)})
        </Button>
        <TextField
          fullWidth
          label="Izoh (ixtiyoriy)"
          placeholder="Masalan: Naqd pul berdi"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 0 }}>
        <Button onClick={onClose}>Bekor qilish</Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          sx={{ bgcolor: "#1e5b3d", "&:hover": { bgcolor: "#17462f" } }}
        >
          Tasdiqlash
        </Button>
      </DialogActions>
    </Dialog>
  );
}
