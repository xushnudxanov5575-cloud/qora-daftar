import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Paper,
  Typography,
} from "@mui/material";
import PrintIcon from "@mui/icons-material/Print";

import { formatUzPhoneInput } from "../utils/textHelpers";
import { formatDate, formatMoney } from "../utils/formatters";

export default function ReceiptDialog({
  open,
  target,
  customer,
  shopName,
  debtSummaries,
  totalPaid,
  onClose,
}) {
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (!open || !customer) return;
    const debtId = target?.debt?.id || "all";
    const phone = String(customer.phone || "").replace(/\D/g, "");
    const code = String(target?.receiptNumber || `${phone.slice(-4)}${String(debtId).slice(-4)}`);
    const portalUrl = `${window.location.origin}/portal?phone=${encodeURIComponent(phone)}&code=${encodeURIComponent(code)}&debt=${encodeURIComponent(debtId)}`;
    QRCode.toDataURL(portalUrl, { width: 160, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [open, customer, target]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle fontWeight={800}>Chek / ma’lumotnoma</DialogTitle>
      <DialogContent>
        <Paper
          className="receipt-print"
          variant="outlined"
          sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}
        >
          <Typography variant="h5" fontWeight={800} color="text.primary">
            {shopName}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Qarzdor: {customer.name} ·{" "}
            {formatUzPhoneInput(customer.phone) || customer.phone}
          </Typography>
          <Divider sx={{ my: 2 }} />
          {target?.debt ? (
            <>
              <Typography variant="h6" fontWeight={700}>
                {target.debt.title || "Qarz"}
              </Typography>
              <Typography sx={{ mt: 1 }}>
                Sana: {formatDate(target.debt.date)}
                {target.debt.dueDate
                  ? ` · Qaytarish sanasi: ${formatDate(target.debt.dueDate)}`
                  : ""}
              </Typography>
              {target.debt.items?.map((item, index) => (
                <Typography key={`${target.debt.id}-item-${index}`} variant="body2">
                  {item.name} · {item.quantity} × {formatMoney(item.unitPrice)} = {formatMoney(item.total)}
                </Typography>
              ))}
              <Typography sx={{ mt: 1 }}>
                Boshlang‘ich summa: {formatMoney(target.debt.originalAmount)}
              </Typography>
              <Typography>
                To‘langan: {formatMoney(target.debt.paidAmount)}
              </Typography>
              <Typography fontWeight={800}>
                Qoldiq: {formatMoney(target.debt.remainingAmount)}
              </Typography>
              {target.payments?.length > 0 && (
                <>
                  <Divider sx={{ my: 2 }} />
                  <Typography fontWeight={700}>To‘lovlar tarixi</Typography>
                  {target.payments.map((payment) => (
                    <Typography key={payment.id} variant="body2" sx={{ mt: 0.75 }}>
                      {formatDate(payment.date)} · {formatMoney(payment.amount)}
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
              <Typography>Jami to‘langan: {formatMoney(totalPaid)}</Typography>
              <Divider sx={{ my: 2 }} />
              {debtSummaries.map((debt) => (
                <Box key={debt.id} sx={{ mb: 1.25 }}>
                  <Typography fontWeight={700}>{debt.title || "Qarz"}</Typography>
                  <Typography variant="body2">
                    Boshlang‘ich: {formatMoney(debt.originalAmount)} · To‘langan:{" "}
                    {formatMoney(debt.paidAmount)} · Qoldiq:{" "}
                    {formatMoney(debt.remainingAmount)}
                  </Typography>
                </Box>
              ))}
            </>
          )}
          <Divider sx={{ my: 2 }} />
          <Typography variant="body2" fontWeight={700}>
            Chek raqami: {target?.receiptNumber || "—"}
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Typography variant="caption" color="text.secondary">
            Chop etilgan sana: {target?.printedAt}
          </Typography>
          {qrDataUrl && (
            <Box sx={{ display: "grid", justifyItems: "center", mt: 2 }}>
              <Box component="img" src={qrDataUrl} alt="Mijoz hisobiga QR-kod" sx={{ width: 160, height: 160 }} />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                Hisobotni himoyalangan mijoz portali orqali ko‘rish
              </Typography>
            </Box>
          )}
        </Paper>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose}>Yopish</Button>
        <Button
          variant="contained"
          startIcon={<PrintIcon />}
          onClick={() => window.print()}
          color="secondary"
        >
          Chop etish
        </Button>
      </DialogActions>
    </Dialog>
  );
}
