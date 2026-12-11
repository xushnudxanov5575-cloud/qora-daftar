import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import PaymentsIcon from "@mui/icons-material/Payments";
import PrintIcon from "@mui/icons-material/Print";
import DeleteIcon from "@mui/icons-material/Delete";

import { isDebtOverdue } from "../utils/debtUtils";
import { formatDate, formatMoney } from "../utils/formatters";

export default function HistoryDialog({
  open,
  customer,
  debtSummaries,
  onClose,
  onPayment,
  onReceipt,
  onDelete,
}) {
  const history = Array.isArray(customer.history) ? customer.history : [];

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="lg">
      <DialogTitle fontWeight={800}>Qarz va to‘lovlar tarixi</DialogTitle>
      <DialogContent>
        <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
          {debtSummaries.map((debt) => (
            <Paper key={debt.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
              <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between" }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                    {debt.title || "Qarz"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Sana: {formatDate(debt.date)}
                    {debt.dueDate ? ` · Qaytarish: ${formatDate(debt.dueDate)}` : ""}
                  </Typography>
                  {debt.items?.map((item, index) => (
                    <Typography key={`${debt.id}-item-${index}`} variant="caption" color="text.secondary" sx={{ display: "block" }}>
                      {item.name} · {item.quantity} × {formatMoney(item.unitPrice)} = {formatMoney(item.total)}
                    </Typography>
                  ))}
                </Box>
                <Chip
                  size="small"
                  label={debt.remainingAmount <= 0 ? "To‘langan" : isDebtOverdue(debt) ? "Muddati o‘tgan" : "Faol qarz"}
                  color={debt.remainingAmount <= 0 ? "success" : isDebtOverdue(debt) ? "error" : "warning"}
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
                <Typography key={payment.id} variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.5 }}>
                  {formatDate(payment.date)} · {formatMoney(payment.amount)}
                  {payment.title ? ` · ${payment.title}` : ""}
                </Typography>
              ))}
              {debt.customerAcknowledgement && (
                <Alert severity="info" sx={{ mt: 1 }}>
                  Mijoz{" "}
                  {debt.customerAcknowledgement.confirmed ? "ko‘rganini tasdiqladi" : "izoh qoldirdi"}
                  {debt.customerAcknowledgement.note ? `: ${debt.customerAcknowledgement.note}` : ""}
                </Alert>
              )}
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                {debt.remainingAmount > 0 && (
                  <Button size="small" startIcon={<PaymentsIcon />} onClick={() => onPayment(debt)}>
                    To‘lov qabul qilish
                  </Button>
                )}
                {!debt.isLegacyBalance && (
                  <Tooltip title="Chekni ko‘rish va chop etish">
                    <IconButton size="small" aria-label={`${customer.name} qarz cheki`} onClick={() => onReceipt(debt)}>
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
              {history.map((item) => {
                const isPayment = item.type === "payment";
                const debt = isPayment
                  ? null
                  : debtSummaries.find((entry) => String(entry.id) === String(item.id));
                const overdue = debt ? isDebtOverdue(debt) : false;
                return (
                  <TableRow key={item.id}>
                    <TableCell>{formatDate(item.date)}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={isPayment ? "To‘lov" : debt?.remainingAmount <= 0 ? "To‘langan" : overdue ? "Muddati o‘tgan" : "Faol qarz"}
                        sx={{
                          fontWeight: 700,
                          backgroundColor: isPayment || debt?.remainingAmount <= 0 ? "#e8f5e9" : "#fff1e6",
                          color: isPayment || debt?.remainingAmount <= 0 ? "#1e5b3d" : overdue ? "#c62828" : "#b45309",
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <Typography fontWeight={600}>{item.title}</Typography>
                      {item.note && <Typography variant="caption" color="text.secondary">{item.note}</Typography>}
                      {debt && (
                        <Stack spacing={0.5} sx={{ mt: 1 }}>
                          <Typography variant="caption" color="text.secondary">
                            Boshlang‘ich summa: {formatMoney(debt.originalAmount)} · To‘langan: {formatMoney(debt.paidAmount)} · Qoldiq: {formatMoney(debt.remainingAmount)}
                          </Typography>
                          {debt.dueDate && (
                            <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                              <Typography variant="caption">Qaytarish sanasi: {formatDate(debt.dueDate)}</Typography>
                              {overdue && <Chip size="small" color="error" label="Muddati o‘tgan" />}
                            </Stack>
                          )}
                          {debt.items?.map((product, index) => (
                            <Typography
                              key={`${debt.id}-item-${index}`}
                              variant="caption"
                              color="text.secondary"
                            >
                              {product.name} · {product.quantity} × {formatMoney(product.unitPrice)} = {formatMoney(product.total)}
                            </Typography>
                          ))}
                          {debt.paymentHistory?.map((payment) => (
                            <Typography key={payment.id} variant="caption" color="text.secondary">
                              To‘lov: {formatDate(payment.date)} · {formatMoney(payment.amount)}
                              {payment.title ? ` · ${payment.title}` : ""}
                            </Typography>
                          ))}
                          {item.customerAcknowledgement && (
                            <Alert severity="info" sx={{ mt: 0.5, py: 0, "& .MuiAlert-message": { py: 0.5 } }}>
                              Mijoz {item.customerAcknowledgement.confirmed ? "qarzni ko‘rganini tasdiqladi" : "izoh qoldirdi"}
                              {item.customerAcknowledgement.note ? `: ${item.customerAcknowledgement.note}` : ""}
                              {item.customerAcknowledgement.date ? ` (${item.customerAcknowledgement.date})` : ""}
                            </Alert>
                          )}
                        </Stack>
                      )}
                    </TableCell>
                    <TableCell>{item.quantity ? `${item.quantity} ta` : "—"}</TableCell>
                    <TableCell align="right">
                      <Typography fontWeight={700} color={isPayment ? "#1e5b3d" : "#b45309"}>
                        {isPayment ? "-" : "+"}{formatMoney(item.amount)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end" }}>
                        {debt && debt.remainingAmount > 0 && (
                          <Button size="small" startIcon={<PaymentsIcon />} onClick={() => onPayment(debt)}>
                            To‘lov qabul qilish
                          </Button>
                        )}
                        {debt && (
                          <Tooltip title="Chekni ko‘rish va chop etish">
                            <IconButton size="small" aria-label={`${customer.name} qarz cheki`} onClick={() => onReceipt(debt)}>
                              <PrintIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="Yozuvni o‘chirish">
                          <IconButton size="small" onClick={() => onDelete(item)} sx={{ color: "#c62828" }}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    </TableCell>
                  </TableRow>
                );
              })}
              {history.length === 0 && (
                <TableRow><TableCell colSpan={6} align="center">Hozircha yozuvlar yo‘q</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      <DialogActions sx={{ p: 2 }}>
        <Button onClick={onClose}>Yopish</Button>
      </DialogActions>
    </Dialog>
  );
}
