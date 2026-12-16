import { Box, Paper, Typography } from "@mui/material";

import {
  getCustomerDebtSummaries,
  getCustomerTotalPaid,
  isDebtOverdue,
} from "../utils/debtUtils";
import { formatMoney } from "../utils/formatters";

export default function StatsCards({ customers = [] }) {
  const totalDebt = customers.reduce(
    (sum, customer) => sum + Number(customer.debt || 0),
    0
  );
  const totalPaid = customers.reduce(
    (sum, customer) => sum + getCustomerTotalPaid(customer),
    0
  );
  const activeDebtorCount = customers.filter(
    (customer) => Number(customer.debt || 0) > 0
  ).length;
  const overdueDebtCount = customers.reduce(
    (sum, customer) =>
      sum + getCustomerDebtSummaries(customer).filter(isDebtOverdue).length,
    0
  );
  const stats = [
    { label: "QOLGAN QARZ", value: formatMoney(totalDebt), color: "warning.main" },
    { label: "TO‘LANGAN", value: formatMoney(totalPaid), color: "secondary.main" },
    { label: "FAOL QARZDORLAR", value: `${activeDebtorCount} ta`, color: "primary.main" },
    { label: "MUDDATI O‘TGANLAR", value: `${overdueDebtCount} ta`, color: "error.main" },
  ];

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(2, minmax(0, 1fr))",
          lg: "repeat(auto-fit, minmax(220px, 1fr))",
        },
        gap: { xs: 1.25, md: 2 },
        mb: 2,
      }}
    >
      {stats.map((stat) => (
        <Paper
          key={stat.label}
          elevation={0}
          sx={{ p: { xs: 1.5, sm: 2.5 }, minHeight: 104 }}
        >
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ display: "block", lineHeight: 1.3 }}
          >
            {stat.label}
          </Typography>
          <Typography
            fontWeight={800}
            color={stat.color}
            sx={{
              mt: 1,
              fontSize: { xs: 17, sm: 24 },
              lineHeight: 1.25,
              overflowWrap: "anywhere",
            }}
          >
            {stat.value}
          </Typography>
        </Paper>
      ))}
    </Box>
  );
}
