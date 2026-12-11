import { Box, Paper, Typography } from "@mui/material";

import {
  getCustomerDebtSummaries,
  getCustomerTotalPaid,
  isDebtOverdue,
} from "../utils/debtUtils";
import { formatMoney } from "../utils/formatters";

export default function StatsCards({ customers }) {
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
    { label: "Jami aktiv qarz", value: formatMoney(totalDebt), color: "#b45309" },
    { label: "Jami to‘langan", value: formatMoney(totalPaid), color: "#1e5b3d" },
    { label: "Faol qarzdorlar", value: `${activeDebtorCount} ta`, color: "#173c2f" },
    { label: "Muddati o‘tgan qarzlar", value: `${overdueDebtCount} ta`, color: "#c62828" },
  ];

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "repeat(2, minmax(0, 1fr))",
          md: "repeat(4, minmax(0, 1fr))",
        },
        gap: 1.5,
        mb: 3,
      }}
    >
      {stats.map((stat) => (
        <Paper
          key={stat.label}
          elevation={0}
          sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3 }}
        >
          <Typography variant="body2" color="text.secondary">
            {stat.label}
          </Typography>
          <Typography
            fontWeight={800}
            color={stat.color}
            sx={{
              mt: 0.75,
              fontSize: { xs: "1rem", sm: "1.25rem" },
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
