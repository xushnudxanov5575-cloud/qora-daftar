import { useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import { getCustomerDebtSummaries, isDebtOverdue } from "../utils/debtUtils";
import { formatMoney, getTodayISODate } from "../utils/formatters";
import { logError } from "../utils/logger.js";

export default function DueReminderBanner({ customers = [] }) {
  const [copyState, setCopyState] = useState("idle");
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
  const dueSoonCount = reminders.length - overdueCount;
  const summary = `${overdueCount} ta qarzning muddati o‘tgan, ${dueSoonCount} ta qarzning muddati 3 kun ichida tugaydi.`;

  const copyReminderText = async () => {
    const text = [
      summary,
      ...reminders.map(
        ({ customer, debt }) =>
          `${customer.name} — ${formatMoney(debt.remainingAmount)}, ${
            isDebtOverdue(debt, today)
              ? "muddati o‘tgan"
              : `muddat: ${debt.dueDate}`
          }`
      ),
    ].join("\n");

    try {
      if (!globalThis.navigator?.clipboard?.writeText) {
        throw new Error("Bu brauzer matn nusxalashni qo‘llamaydi");
      }
      await globalThis.navigator.clipboard.writeText(text);
      setCopyState("copied");
      globalThis.setTimeout(() => setCopyState("idle"), 2000);
    } catch (error) {
      logError(error, { area: "reminder-copy" });
      setCopyState("error");
    }
  };

  return (
    <Alert
      severity="warning"
      action={
        <Button
          color="inherit"
          size="small"
          onClick={copyReminderText}
          sx={{ whiteSpace: "nowrap", alignSelf: "center" }}
        >
          {copyState === "copied"
            ? "Nusxalandi"
            : "Eslatma matnini nusxalash"}
        </Button>
      }
      sx={{
        mb: 2,
        borderRadius: 3,
        bgcolor: "custom.warningBanner",
        borderColor: "custom.warningBannerBorder",
        color: "custom.warningBannerText",
        alignItems: "flex-start",
        "& .MuiAlert-icon": { color: "warning.main" },
        "& .MuiAlert-action": {
          alignItems: "center",
          pt: 0,
          mr: 0,
        },
      }}
    >
      <Box>
        <Typography fontWeight={700} sx={{ mb: 0.5 }}>
          {summary}
        </Typography>
        <Stack spacing={0.25} sx={{ display: { xs: "none", sm: "flex" } }}>
          {reminders.map(({ customer, debt }) => (
            <Typography key={`${customer.id}-${debt.id}`} variant="body2">
              {customer.name} · {debt.title || "Qarz"} · {formatMoney(debt.remainingAmount)} ·{" "}
              {isDebtOverdue(debt, today) ? "muddati o‘tgan" : debt.dueDate}
            </Typography>
          ))}
        </Stack>
        {copyState === "error" && (
          <Typography variant="caption" role="alert">
            Eslatmani nusxalab bo‘lmadi. Brauzer ruxsatini tekshiring.
          </Typography>
        )}
      </Box>
    </Alert>
  );
}
