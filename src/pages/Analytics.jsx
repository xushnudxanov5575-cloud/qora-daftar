import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Paper,
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress,
  Stack,
} from "@mui/material";
import { formatMoney } from "../utils/formatters";
import { getCustomerDebtSummaries, isDebtOverdue } from "../utils/debtUtils";

export default function Analytics({ customers }) {
  const navigate = useNavigate();
  const [now] = useState(() => new Date());

  const stats = useMemo(() => {
    let totalGivenDebt = 0;
    let totalPaid = 0;
    const allTransactions = [];

    customers.forEach((customer) => {
      (customer.history || []).forEach((item) => {
        const amt = Number(item.amount || 0);
        if (item.type === "payment") {
          totalPaid += amt;
        } else {
          totalGivenDebt += amt;
        }

        allTransactions.push({
          ...item,
          customerId: customer.id,
          customerName: customer.name,
        });
      });
    });

    const currentTotalDebt = customers.reduce(
      (sum, c) => sum + Number(c.debt || 0),
      0
    );

    const topDebtors = [...customers]
      .filter((c) => Number(c.debt || 0) > 0)
      .sort((a, b) => Number(b.debt || 0) - Number(a.debt || 0))
      .slice(0, 5);

    const recentTransactions = allTransactions
      .sort((a, b) => Number(b.id || 0) - Number(a.id || 0))
      .slice(0, 10);
    const monthly = Array.from({ length: 12 }, (_unused, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 11 + index, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;
      const transactions = allTransactions.filter((item) =>
        String(item.date || "").startsWith(key)
      );
      return {
        key,
        label: month.toLocaleDateString("uz-UZ", { month: "short" }),
        given: transactions
          .filter((item) => item.type !== "payment")
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
        paid: transactions
          .filter((item) => item.type === "payment")
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
      };
    });
    const overdueDebts = customers.flatMap((customer) =>
      getCustomerDebtSummaries(customer)
        .filter(isDebtOverdue)
        .map((debt) => ({ customer, debt }))
    );

    return {
      totalGivenDebt,
      totalPaid,
      currentTotalDebt,
      topDebtors,
      recentTransactions,
      monthly,
      overdueDebts,
    };
  }, [customers, now]);

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" fontWeight={800} color="#173c2f" sx={{ mb: 0.5 }}>
        Statistika va hisobotlar
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Do‘koningizdagi barcha qarz va to‘lovlar bo‘yicha umumiy ko‘rsatkichlar
      </Typography>

      {/* 3 ta asosiy karta */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <Paper
            elevation={0}
            sx={{
              p: 3,
              borderRadius: 4,
              background: "linear-gradient(135deg, #173c2f, #2f7255)",
              color: "white",
            }}
          >
            <Typography sx={{ color: "rgba(255,255,255,0.75)" }}>
              Hozirgi qolgan qarz
            </Typography>
            <Typography variant="h4" fontWeight={800} sx={{ mt: 1 }}>
              {formatMoney(stats.currentTotalDebt)}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
            <Typography color="text.secondary">
              Jami berilgan qarzlar
            </Typography>
            <Typography
              variant="h4"
              fontWeight={800}
              color="#b45309"
              sx={{ mt: 1 }}
            >
              {formatMoney(stats.totalGivenDebt)}
            </Typography>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
            <Typography color="text.secondary">
              Jami undirilgan to‘lovlar
            </Typography>
            <Typography
              variant="h4"
              fontWeight={800}
              color="#1e5b3d"
              sx={{ mt: 1 }}
            >
              {formatMoney(stats.totalPaid)}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12}>
          <Paper elevation={0} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4 }}>
            <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 0.5 }}>
              Oylik qarz va to‘lovlar
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Oxirgi 12 oy bo‘yicha summa (so‘m)
            </Typography>
            {(() => {
              const maxValue = Math.max(
                1,
                ...stats.monthly.flatMap((month) => [month.given, month.paid])
              );
              return (
                <Box sx={{ width: "100%", overflowX: "auto", mt: 2 }}>
                  <svg
                    viewBox="0 0 720 210"
                    role="img"
                    aria-label="Oxirgi 12 oylik berilgan qarz va to‘lovlar diagrammasi"
                    style={{ width: "100%", minWidth: 560, height: "auto" }}
                  >
                    {stats.monthly.map((month, index) => {
                      const x = 14 + index * 58;
                      const givenHeight = Math.max(2, (month.given / maxValue) * 145);
                      const paidHeight = Math.max(2, (month.paid / maxValue) * 145);
                      return (
                        <g key={month.key}>
                          <rect x={x} y={165 - givenHeight} width="19" height={givenHeight} rx="4" fill="#b45309">
                            <title>{month.label}: berilgan {formatMoney(month.given)}</title>
                          </rect>
                          <rect x={x + 23} y={165 - paidHeight} width="19" height={paidHeight} rx="4" fill="#1e5b3d">
                            <title>{month.label}: qaytgan {formatMoney(month.paid)}</title>
                          </rect>
                          <text x={x + 21} y="190" textAnchor="middle" fontSize="11" fill="currentColor">
                            {month.label}
                          </text>
                        </g>
                      );
                    })}
                    <line x1="8" y1="166" x2="712" y2="166" stroke="#9eaaa3" strokeWidth="1" />
                  </svg>
                </Box>
              );
            })()}
            <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
              <Chip size="small" label="Berilgan qarz" sx={{ bgcolor: "#fff1e6", color: "#b45309" }} />
              <Chip size="small" label="Qaytgan to‘lov" sx={{ bgcolor: "#e8f5e9", color: "#1e5b3d" }} />
            </Stack>
          </Paper>
        </Grid>
        <Grid item xs={12}>
          <Paper elevation={0} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4 }}>
            <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 2 }}>
              Muddati o‘tgan qarzlar ({stats.overdueDebts.length})
            </Typography>
            {stats.overdueDebts.length === 0 ? (
              <Typography color="text.secondary">Muddati o‘tgan qarzlar yo‘q</Typography>
            ) : (
              <Stack spacing={1}>
                {stats.overdueDebts.map(({ customer, debt }) => (
                  <Box
                    key={`${customer.id}-${debt.id}`}
                    onClick={() => navigate(`/customers/${customer.id}`)}
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 2,
                      alignItems: "center",
                      p: 1.5,
                      borderRadius: 2,
                      bgcolor: "#fff5f5",
                      cursor: "pointer",
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography fontWeight={700}>{customer.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {debt.title || "Qarz"} · muddat: {debt.dueDate}
                      </Typography>
                    </Box>
                    <Chip color="error" label={formatMoney(debt.remainingAmount)} />
                  </Box>
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>
        {/* Eng katta qarzdorlar */}
        <Grid item xs={12} md={5}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4, height: "100%" }}>
            <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 2 }}>
              Eng katta qarzdorlar (Top 5)
            </Typography>

            {stats.topDebtors.length === 0 && (
              <Typography color="text.secondary">
                Hozircha qarzdorlar yo‘q
              </Typography>
            )}

            {stats.topDebtors.map((customer) => {
              const percent =
                stats.currentTotalDebt > 0
                  ? Math.round(
                      (Number(customer.debt || 0) / stats.currentTotalDebt) * 100
                    )
                  : 0;

              return (
                <Box
                  key={customer.id}
                  onClick={() => navigate(`/customers/${customer.id}`)}
                  sx={{
                    mb: 2.5,
                    cursor: "pointer",
                    "&:hover": { opacity: 0.85 },
                  }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      mb: 0.5,
                    }}
                  >
                    <Typography fontWeight={700}>{customer.name}</Typography>
                    <Typography fontWeight={700} color="#b45309">
                      {formatMoney(customer.debt)} ({percent}%)
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={percent}
                    sx={{
                      height: 8,
                      borderRadius: 4,
                      bgcolor: "#f0f2f1",
                      "& .MuiLinearProgress-bar": { bgcolor: "#b45309" },
                    }}
                  />
                </Box>
              );
            })}
          </Paper>
        </Grid>

        {/* Oxirgi amallar */}
        <Grid item xs={12} md={7}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
            <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 2 }}>
              Oxirgi qarz va to‘lovlar
            </Typography>

            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Sana</TableCell>
                    <TableCell>Mijoz</TableCell>
                    <TableCell>Turi</TableCell>
                    <TableCell align="right">Summa</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.recentTransactions.map((tx) => {
                    const isPayment = tx.type === "payment";
                    return (
                      <TableRow
                        key={tx.id}
                        hover
                        onClick={() => navigate(`/customers/${tx.customerId}`)}
                        sx={{ cursor: "pointer" }}
                      >
                        <TableCell>{tx.date}</TableCell>
                        <TableCell>
                          <Typography fontWeight={600}>
                            {tx.customerName}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={isPayment ? "To‘lov" : "Qarz"}
                            sx={{
                              fontWeight: 700,
                              bgcolor: isPayment ? "#e8f5e9" : "#fff1e6",
                              color: isPayment ? "#1e5b3d" : "#b45309",
                            }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Typography
                            fontWeight={700}
                            color={isPayment ? "#1e5b3d" : "#b45309"}
                          >
                            {isPayment ? "-" : "+"}
                            {formatMoney(tx.amount)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    );
                  })}

                  {stats.recentTransactions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} align="center">
                        Hozircha amallar yo‘q
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}