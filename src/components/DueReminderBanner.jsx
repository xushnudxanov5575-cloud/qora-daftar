import { Alert, Stack, Typography } from "@mui/material";
import { getCustomerDebtSummaries, isDebtOverdue } from "../utils/debtUtils";
import { formatMoney, getTodayISODate } from "../utils/formatters";

export default function DueReminderBanner({ customers = [] }) {
  const today = getTodayISODate();
  const dueSoonDate = new Date(`${today}T00:00:00`);
  dueSoonDate.setDate(dueSoonDate.getDate() + 3);
  const dueSoonLimit = `${dueSoonDate.getFullYear()}-${String(
    dueSoonDate.getMonth() + 1
  ).padStart(2, "0")}-${String(dueSoonDate.getDate()).padStart(2, "0")}`;

  const reminders = customers.flatMap((customer) =>
    getCustomerDebtSummaries(customer)
      .filter(
        (debt) =>
          isDebtOverdue(debt, today) ||
          (Number(debt.remainingAmount) > 0 &&
            debt.dueDate >= today &&
            debt.dueDate <= dueSoonLimit)
      )
      .map((debt) => ({ customer, debt }))
  );

  if (!reminders.length) return null;
  const overdueCount = reminders.filter(({ debt }) => isDebtOverdue(debt, today)).length;

  return (
    <Alert severity={overdueCount ? "error" : "warning"} sx={{ mb: 2.5, borderRadius: 3 }}>
      <Typography fontWeight={800} sx={{ mb: 0.5 }}>
        {overdueCount
          ? `${overdueCount} ta qarz muddati o‘tgan`
          : "Yaqin 3 kunda qaytarish muddati keladigan qarzlar"}
      </Typography>
      <Stack spacing={0.25}>
        {reminders.map(({ customer, debt }) => (
          <Typography key={`${customer.id}-${debt.id}`} variant="body2">
            {customer.name} · {debt.title || "Qarz"} · {formatMoney(debt.remainingAmount)} ·{" "}
            {isDebtOverdue(debt, today) ? "muddati o‘tgan" : debt.dueDate}
          </Typography>
        ))}
      </Stack>
    </Alert>
  );
}
