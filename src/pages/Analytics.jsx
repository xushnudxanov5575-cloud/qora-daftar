import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  LinearProgress,
  Stack,
  Button,
} from "@mui/material";
import { formatMoney, getTodayISODate } from "../utils/formatters";
import { getCustomerDebtSummaries, isDebtOverdue } from "../utils/debtUtils";
import * as XLSX from "@e965/xlsx";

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
    const monthly = Array.from({ length: 3 }, (_unused, index) => {
      const month = new Date(now.getFullYear(), now.getMonth() - 2 + index, 1);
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
    const todayKey = getTodayISODate();
    const todayTransactions = allTransactions.filter(
      (item) => String(item.date || "").slice(0, 10) === todayKey
    );
    const todayGiven = todayTransactions
      .filter((item) => item.type === "debt")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const todayPaid = todayTransactions
      .filter((item) => item.type === "payment")
      .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const todayByMethod = ["cash", "card", "transfer"].reduce(
      (totals, method) => ({
        ...totals,
        [method]: todayTransactions
          .filter(
            (item) =>
              item.type === "payment" &&
              (item.paymentMethod || "cash") === method
          )
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
      }),
      {}
    );

    return {
      totalGivenDebt,
      totalPaid,
      currentTotalDebt,
      topDebtors,
      recentTransactions,
      monthly,
      overdueDebts,
      today: {
        given: todayGiven,
        paid: todayPaid,
        cashBox: todayPaid,
        byMethod: todayByMethod,
      },
    };
  }, [customers, now]);

  const exportTodayReport = () => {
    const rows = [
      { "Ko‘rsatkich": "Bugun berilgan qarzlar", "Summa": stats.today.given },
      { "Ko‘rsatkich": "Bugun qabul qilingan to‘lovlar", "Summa": stats.today.paid },
      { "Ko‘rsatkich": "Naqd", "Summa": stats.today.byMethod.cash },
      { "Ko‘rsatkich": "Karta", "Summa": stats.today.byMethod.card },
      { "Ko‘rsatkich": "O‘tkazma", "Summa": stats.today.byMethod.transfer },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(rows),
      "Bugungi hisobot"
    );
    XLSX.writeFile(
      workbook,
      `kassa-${getTodayISODate()}.xlsx`
    );
  };

  return (
    <Box sx={{ p: 0 }}>
      <Typography variant="h4" color="text.primary" sx={{ mb: 0.5 }}>
        Statistika va hisobotlar
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Do‘koningizdagi barcha qarz va to‘lovlar bo‘yicha umumiy ko‘rsatkichlar
      </Typography>
      <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, mb: 2 }}>
        <Typography variant="h6" fontWeight={800} sx={{ mb: 1 }}>
          Bugungi kassa hisobot — {getTodayISODate()}
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ mb: 2 }}>
          <Chip color="warning" label={`Berilgan: ${formatMoney(stats.today.given)}`} />
          <Chip color="success" label={`To‘lovlar: ${formatMoney(stats.today.paid)}`} />
          <Chip label={`Naqd: ${formatMoney(stats.today.byMethod.cash)}`} />
          <Chip label={`Karta: ${formatMoney(stats.today.byMethod.card)}`} />
          <Chip label={`O‘tkazma: ${formatMoney(stats.today.byMethod.transfer)}`} />
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="contained" onClick={exportTodayReport}>
            Excel eksport
          </Button>
          <Button variant="outlined" onClick={() => window.print()}>
            Chop etish
          </Button>
        </Stack>
      </Paper>

      {/* 3 ta asosiy karta */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" },
          gap: 2,
          mb: 2,
        }}
      >
          <Paper
            sx={{
              p: 2.5,
              bgcolor: "primary.main",
              borderColor: "primary.main",
              color: "primary.contrastText",
            }}
          >
            <Typography sx={{ color: "rgba(255,255,255,0.75)" }}>
              Hozirgi qolgan qarz
            </Typography>
            <Typography variant="h4" fontWeight={800} sx={{ mt: 1 }}>
              {formatMoney(stats.currentTotalDebt)}
            </Typography>
          </Paper>

          <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
            <Typography color="text.secondary">
              Jami berilgan qarzlar
            </Typography>
            <Typography
              variant="h4"
              fontWeight={800}
              color="warning.main"
              sx={{ mt: 1 }}
            >
              {formatMoney(stats.totalGivenDebt)}
            </Typography>
          </Paper>

          <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
            <Typography color="text.secondary">
              Jami undirilgan to‘lovlar
            </Typography>
            <Typography
              variant="h4"
              fontWeight={800}
              color="secondary.main"
              sx={{ mt: 1 }}
            >
              {formatMoney(stats.totalPaid)}
            </Typography>
          </Paper>
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(12, minmax(0, 1fr))" },
          gap: 2,
        }}
      >
          <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, gridColumn: "1 / -1" }}>
            <Typography variant="h6" color="text.primary" sx={{ mb: 0.5 }}>
              Oylik qarz va to‘lovlar
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Oxirgi 3 oy bo‘yicha summa (so‘m)
            </Typography>
            {(() => {
              const maxValue = Math.max(
                1,
                ...stats.monthly.flatMap((month) => [month.given, month.paid])
              );
              return (
                <Box
                  role="img"
                  aria-label="Oxirgi 3 oylik berilgan qarz va to‘lovlar diagrammasi"
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                    gap: 1.5,
                    mt: 2,
                    px: { xs: 0, sm: 2 },
                  }}
                >
                  {stats.monthly.map((month) => (
                    <Box
                      key={month.key}
                      sx={{
                        minWidth: 0,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                          width: "100%",
                          height: 120,
                          borderBottom: 1,
                          borderColor: "divider",
                          alignItems: "flex-end",
                          justifyContent: "center",
                        }}
                      >
                        <Box
                          title={`${month.label}: berilgan ${formatMoney(month.given)}`}
                          sx={{
                            width: { xs: 20, sm: 34 },
                            height: `${Math.max(3, (month.given / maxValue) * 100)}%`,
                            minHeight: 3,
                            bgcolor: "warning.main",
                            borderRadius: "4px 4px 0 0",
                          }}
                        />
                        <Box
                          title={`${month.label}: qaytgan ${formatMoney(month.paid)}`}
                          sx={{
                            width: { xs: 20, sm: 34 },
                            height: `${Math.max(3, (month.paid / maxValue) * 100)}%`,
                            minHeight: 3,
                            bgcolor: "secondary.main",
                            borderRadius: "4px 4px 0 0",
                          }}
                        />
                      </Stack>
                      <Typography variant="caption" sx={{ mt: 0.75 }}>
                        {month.label}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              );
            })()}
            <Stack direction="row" spacing={2} sx={{ mt: 1.5 }}>
              <Chip size="small" color="warning" label="Berilgan qarz" />
              <Chip size="small" color="success" label="Qaytgan to‘lov" />
            </Stack>
          </Paper>
          <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, gridColumn: "1 / -1" }}>
            <Typography variant="h6" color="text.primary" sx={{ mb: 2 }}>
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
                      bgcolor: "error.light",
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
          <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, height: "100%", gridColumn: { xs: "1 / -1", md: "span 5" } }}>
            <Typography variant="h6" color="text.primary" sx={{ mb: 2 }}>
              Eng katta qarzdorlar (Top 5)
            </Typography>
            {stats.topDebtors.length === 0 && (
              <Typography color="text.secondary">Hozircha qarzdorlar yo‘q</Typography>
            )}
            {stats.topDebtors.map((customer) => {
              const percent =
                stats.currentTotalDebt > 0
                  ? Math.round((Number(customer.debt || 0) / stats.currentTotalDebt) * 100)
                  : 0;
              return (
                <Box
                  key={customer.id}
                  onClick={() => navigate(`/customers/${customer.id}`)}
                  sx={{ mb: 2, cursor: "pointer", "&:hover": { opacity: 0.85 } }}
                >
                  <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.5 }}>
                    <Typography fontWeight={700}>{customer.name}</Typography>
                    <Typography fontWeight={700} color="warning.main">
                      {formatMoney(customer.debt)} ({percent}%)
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={percent}
                    sx={{
                      height: 8,
                      borderRadius: 4,
                      bgcolor: "action.hover",
                      "& .MuiLinearProgress-bar": { bgcolor: "warning.main" },
                    }}
                  />
                </Box>
              );
            })}
          </Paper>
          <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, gridColumn: { xs: "1 / -1", md: "span 7" } }}>
            <Typography variant="h6" color="text.primary" sx={{ mb: 2 }}>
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
                          <Typography fontWeight={600}>{tx.customerName}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={isPayment ? "To‘lov" : "Qarz"}
                            color={isPayment ? "success" : "warning"}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Typography fontWeight={700} color={isPayment ? "secondary.main" : "warning.main"}>
                            {isPayment ? "-" : "+"}{formatMoney(tx.amount)}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {stats.recentTransactions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} align="center">Hozircha amallar yo‘q</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Paper>
      </Box>
    </Box>
  );
}