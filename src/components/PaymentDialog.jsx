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
import { validatePaymentAmount } from "../utils/validation";

export default function PaymentDialog({
  open,
  debtTitle,
  remainingAmount,
  onClose,
  onSubmit,
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [error, setError] = useState("");

  const handleSubmit = () => {
    const validation = validatePaymentAmount(amount, remainingAmount);
    if (!validation.success) {
      setError(validation.error);
      return;
    }

    const submitError = onSubmit(validation.amount, note, paymentMethod);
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
          slotProps={{
            htmlInput: {
              inputMode: "numeric",
              min: 1,
              max: remainingAmount,
              step: 1,
              autoComplete: "off",
            },
          }}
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
          select
          fullWidth
          label="To‘lov usuli"
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value)}
          sx={{ mb: 2 }}
        >
          <option value="cash">Naqd</option>
          <option value="card">Karta</option>
          <option value="transfer">O‘tkazma</option>
        </TextField>
        <TextField
          fullWidth
          label="Izoh (ixtiyoriy)"
          placeholder="Masalan: Naqd pul berdi"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          autoComplete="off"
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
          color="secondary"
        >
          Tasdiqlash
        </Button>
      </DialogActions>
    </Dialog>
  );
}
