import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";

import { formatMoney } from "../utils/formatters";
import { parsePositiveAmount, parsePositiveInteger } from "../utils/validation";

export default function DebtForm({ customer, onClose, onSubmit }) {
  const [items, setItems] = useState([
    { id: 1, name: "", quantity: "1", unitPrice: "" },
  ]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");
  const hasProductItems = items.some(
    (item) => item.name.trim() || item.unitPrice.trim()
  );
  const validItems = items.map((item) => ({
    id: item.id,
    name: item.name.trim(),
    quantity: parsePositiveInteger(item.quantity),
    unitPrice: parsePositiveAmount(item.unitPrice),
  }));
  const itemsTotal = validItems.reduce(
    (sum, item) =>
      item.name && item.quantity && item.unitPrice
        ? sum + item.quantity * item.unitPrice
        : sum,
    0
  );
  const itemsTotalInvalid =
    !Number.isSafeInteger(itemsTotal) || itemsTotal > 1_000_000_000_000;
  const parsedAmount = hasProductItems
    ? itemsTotalInvalid
      ? 0
      : itemsTotal
    : parsePositiveAmount(amount) || 0;

  const handleSubmit = () => {
    if (
      hasProductItems &&
      validItems.some((item) => !item.name || !item.quantity || !item.unitPrice)
    ) {
      setError("Har bir mahsulot uchun nom, musbat miqdor va narx kiriting");
      return;
    }
    if (hasProductItems && itemsTotalInvalid) {
      setError("Mahsulotlar jami 1 trillion so‘mdan oshmasligi kerak");
      return;
    }

    const numericAmount = hasProductItems
      ? parsedAmount
      : parsePositiveAmount(amount);
    if (!numericAmount) {
      setError(`Qarz summasi 1 dan ${formatMoney(1_000_000_000_000)} gacha bo‘lgan butun son bo‘lsin`);
      return;
    }
    if (!parsePositiveAmount(Number(customer?.debt || 0) + numericAmount)) {
      setError("Mijozning jami qarzi 1 trillion so‘mdan oshmasligi kerak");
      return;
    }
    onSubmit({
      amount: numericAmount,
      productName: hasProductItems
        ? validItems.map((item) => item.name).join(", ")
        : "Qo‘shimcha qarz",
      items: hasProductItems
        ? validItems.map(({ name, quantity, unitPrice }) => ({
            name,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
          }))
        : [],
      quantity:
        hasProductItems && validItems.length === 1
          ? validItems[0].quantity
          : null,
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
        <Typography fontWeight={700} sx={{ mb: 1 }}>
          Mahsulotlar ro‘yxati
        </Typography>
        <Stack spacing={1.5} sx={{ mb: 1.5 }}>
          {items.map((item) => (
            <Box
              key={item.id}
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "1fr 1fr auto",
                  sm: "minmax(0, 2fr) 1fr 1fr auto",
                },
                gap: 1,
                alignItems: "center",
              }}
            >
              <TextField
                fullWidth
                label="Mahsulot nomi"
                value={item.name}
                onChange={(event) =>
                  {
                    setError("");
                    setItems((previous) =>
                      previous.map((entry) =>
                        entry.id === item.id
                          ? { ...entry, name: event.target.value }
                          : entry
                      )
                    );
                  }
                }
                sx={{ gridColumn: { xs: "1 / -1", sm: "auto" } }}
              />
              <TextField
                fullWidth
                type="number"
                label="Soni"
                value={item.quantity}
                onChange={(event) =>
                  {
                    setError("");
                    setItems((previous) =>
                      previous.map((entry) =>
                        entry.id === item.id
                          ? { ...entry, quantity: event.target.value }
                          : entry
                      )
                    );
                  }
                }
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
              />
              <TextField
                fullWidth
                type="number"
                label="Narxi (so‘m)"
                value={item.unitPrice}
                onChange={(event) =>
                  {
                    setError("");
                    setItems((previous) =>
                      previous.map((entry) =>
                        entry.id === item.id
                          ? { ...entry, unitPrice: event.target.value }
                          : entry
                      )
                    );
                  }
                }
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
              />
              <IconButton
                aria-label="Mahsulot qatorini o‘chirish"
                disabled={items.length === 1}
                onClick={() =>
                  setItems((previous) =>
                    previous.filter((entry) => entry.id !== item.id)
                  )
                }
                color="error"
              >
                <DeleteIcon />
              </IconButton>
            </Box>
          ))}
        </Stack>
        <Button
          size="small"
          startIcon={<AddIcon />}
          onClick={() =>
            setItems((previous) => [
              ...previous,
              {
                id: Date.now() + Math.random(),
                name: "",
                quantity: "1",
                unitPrice: "",
              },
            ])
          }
          sx={{ mb: 2 }}
        >
          Mahsulot qo‘shish
        </Button>
        {hasProductItems ? (
          <Alert severity="success" sx={{ mb: 2 }}>
            Mahsulotlar jami: <strong>{formatMoney(parsedAmount)}</strong>
          </Alert>
        ) : (
          <TextField
            fullWidth
            type="number"
            label="Umumiy qarz summasi (mahsulot qatorisiz)"
            placeholder="Masalan: 150000"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              setError("");
            }}
            sx={{ mb: 2 }}
            autoFocus
            slotProps={{ htmlInput: { min: 1, step: 1 } }}
          />
        )}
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
