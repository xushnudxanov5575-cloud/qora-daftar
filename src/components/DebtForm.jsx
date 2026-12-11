import { useState } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from "@mui/material";

import { formatMoney } from "../utils/formatters";

export default function DebtForm({ customer, onClose, onSubmit }) {
  const [productName, setProductName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");
  const parsedAmount = Number(String(amount).replace(/\s/g, "")) || 0;

  const handleSubmit = () => {
    const numericAmount = Number(String(amount).replace(/\s/g, ""));
    const numericQuantity = Number(quantity);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Qarz summasini kiriting");
      return;
    }

    onSubmit({
      amount: numericAmount,
      productName: productName.trim() || "Qo‘shimcha qarz",
      quantity: numericQuantity > 0 ? numericQuantity : null,
      note: note.trim(),
      dueDate: dueDate || null,
    });
    onClose();
  };

  return (
    <Dialog open={Boolean(customer)} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle fontWeight={800}>
        Qarz qo‘shish — {customer?.name}
      </DialogTitle>
      <DialogContent>
        <Alert severity="info" sx={{ mb: 2 }}>
          Eski qarzi: <strong>{formatMoney(customer?.debt || 0)}</strong>
          {parsedAmount > 0 && (
            <>
              <br />
              Yangi jami qarz:{" "}
              <strong>
                {formatMoney(Number(customer?.debt || 0) + parsedAmount)}
              </strong>
            </>
          )}
        </Alert>
        <TextField
          fullWidth
          type="number"
          label="Qarz summasi (so‘m)"
          placeholder="Masalan: 150000"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
            setError("");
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
          slotProps={{ inputLabel: { shrink: true } }}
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
          sx={{ bgcolor: "#b45309", "&:hover": { bgcolor: "#92400e" } }}
        >
          Qarzga qo‘shish
        </Button>
      </DialogActions>
    </Dialog>
  );
}
