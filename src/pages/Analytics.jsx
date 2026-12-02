import { useMemo } from "react";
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
} from "@mui/material";

const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

export default function Analytics({ customers }) {
  const navigate = useNavigate();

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

    return {
      totalGivenDebt,
      totalPaid,
      currentTotalDebt,
      topDebtors,
      recentTransactions,
    };
  }, [customers]);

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