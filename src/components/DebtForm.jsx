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
import { createInstallmentPlan } from "../utils/businessUtils";
import {
  parsePositiveAmount,
  parsePositiveInteger,
  validateDebtAmount,
  validateDebtItems,
} from "../utils/validation";

export default function DebtForm({ customer, onClose, onSubmit }) {
  const [items, setItems] = useState([
    { id: 1, name: "", quantity: "1", unitPrice: "" },
  ]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [installmentType, setInstallmentType] = useState("none");
  const [installmentCount, setInstallmentCount] = useState("3");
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
    const currentDebt = Number(customer?.debt || 0);
    const validation = hasProductItems
      ? validateDebtItems(items, currentDebt)
      : validateDebtAmount(amount, currentDebt);
    if (!validation.success) {
      setError(validation.error);
      return;
    }

    const numericAmount = hasProductItems ? validation.total : validation.amount;
    const submittedItems = hasProductItems ? validation.items : [];
    const projectedDebt = currentDebt + numericAmount;
    const creditLimit = Number(customer?.creditLimit || 0);
    let creditLimitOverride = false;
    if (
      creditLimit > 0 &&
      projectedDebt > creditLimit &&
      !customer?.creditLimitOverride &&
      !(creditLimitOverride = window.confirm(
        `Mijoz kredit limiti ${formatMoney(creditLimit)} so‘m. Yangi jami qarz ${formatMoney(projectedDebt)} so‘m bo‘ladi. Limitdan oshishni tasdiqlaysizmi?`
      ))
    ) {
      setError("Kredit limitidan oshish admin tasdig‘idan so‘ng davom ettiriladi.");
      return;
    }

    const planCount = parsePositiveInteger(installmentCount);
    const installmentPlan =
      installmentType !== "none" && planCount
        ? createInstallmentPlan({
            totalAmount: numericAmount,
            count: planCount,
            frequency: installmentType,
            startDate: dueDate,
          })
        : [];
    onSubmit({
      amount: numericAmount,
      productName: hasProductItems
        ? submittedItems.map((item) => item.name).join(", ")
        : "Qo‘shimcha qarz",
      items: hasProductItems
        ? submittedItems.map(({ name, quantity, unitPrice }) => ({
            name,
            quantity,
            unitPrice,
            total: quantity * unitPrice,
          }))
        : [],
      quantity:
        hasProductItems && submittedItems.length === 1
          ? submittedItems[0].quantity
          : null,
      note: note.trim(),
      dueDate: dueDate || null,
      installmentType,
      installmentCount: installmentType === "none" ? null : planCount,
      installmentPlan,
      creditLimitOverride,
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
                autoComplete="off"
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
                slotProps={{
                  htmlInput: {
                    inputMode: "numeric",
                    min: 1,
                    step: 1,
                    autoComplete: "off",
                  },
                }}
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
            slotProps={{
              htmlInput: {
                inputMode: "numeric",
                min: 1,
                step: 1,
                autoComplete: "off",
              },
            }}
          />
        )}
        <TextField
          fullWidth
          label="Izoh (ixtiyoriy)"
          placeholder="Yozmasangiz ham bo‘ladi"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          sx={{ mb: 2 }}
          autoComplete="off"
        />
        <TextField
          fullWidth
          type="date"
          label="Qaytarish sanasi (ixtiyoriy)"
          value={dueDate}
          onChange={(event) => setDueDate(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 2 }}>
          <TextField
            select
            fullWidth
            label="To‘lov rejasi"
            value={installmentType}
            onChange={(event) => setInstallmentType(event.target.value)}
            slotProps={{ htmlInput: { "aria-label": "Bo‘lib to‘lash davri" } }}
          >
            <option value="none">Reja yo‘q</option>
            <option value="weekly">Haftalik</option>
            <option value="monthly">Oylik</option>
          </TextField>
          {installmentType !== "none" && (
            <TextField
              fullWidth
              type="number"
              label="Necha qismga"
              value={installmentCount}
              onChange={(event) => setInstallmentCount(event.target.value)}
              slotProps={{
                htmlInput: { inputMode: "numeric", min: 1, max: 60, step: 1 },
              }}
            />
          )}
        </Stack>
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
          color="warning"
        >
          Qarzga qo‘shish
        </Button>
      </DialogActions>
    </Dialog>
  );
}
