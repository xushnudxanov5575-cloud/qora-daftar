import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Paper,
  TextField,
  InputAdornment,
  Grid,
  Chip,
  Button,
  Stack,
} from "@mui/material";

import SearchIcon from "@mui/icons-material/Search";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
  normalizeText,
} from "../utils/textHelpers";

const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

export default function Profiles({ customers = [], messages = [] }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");

  const filteredCustomers = useMemo(() => {
    const qNorm = normalizeText(search);
    const qDigits = extractUzLocalDigits(search);
    if (!qNorm && !qDigits) return customers;

    return customers.filter((c) => {
      const nameMatch =
        qNorm && normalizeText(c.name).includes(qNorm);
      const phoneMatch =
        qDigits && extractUzLocalDigits(c.phone).includes(qDigits);
      return nameMatch || phoneMatch;
    });
  }, [customers, search]);

  const getCustomerMessagesCount = (customer) => {
    const localDigits = extractUzLocalDigits(customer.phone);
    return messages.filter(
      (m) =>
        String(m.customerId) === String(customer.id) ||
        (localDigits && String(m.customerPhoneDigits) === localDigits)
    ).length;
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 1080 }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 3,
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight={800} color="#173c2f">
            Mijoz profillari
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Istalgan profilga kiring — qarz, to‘lov va mijoz bilan bevosita
            chat shu profil ichida (lotin va kirillda ishlaydi)
          </Typography>
        </Box>

        <Chip
          label={`${customers.length} ta profil`}
          sx={{
            fontWeight: 800,
            bgcolor: "#e8f5e9",
            color: "#173c2f",
            px: 1,
          }}
        />
      </Box>

      <Paper elevation={0} sx={{ p: 2, mb: 3, borderRadius: 4 }}>
        <TextField
          fullWidth
          placeholder="Profilni ism (lotin/kirill) yoki telefon raqami bo‘yicha qidirish..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      <Grid container spacing={2.5}>
        {filteredCustomers.map((customer) => {
          const msgCount = getCustomerMessagesCount(customer);
          const hasDebt = Number(customer.debt || 0) > 0;

          return (
            <Grid item xs={12} sm={6} md={4} key={customer.id}>
              <Paper
                elevation={0}
                onClick={() => navigate(`/customers/${customer.id}`)}
                sx={{
                  p: 2.5,
                  borderRadius: 4,
                  cursor: "pointer",
                  border: "1px solid #e2eae6",
                  transition: "all 0.15s ease",
                  "&:hover": {
                    borderColor: "#1e5b3d",
                    bgcolor: "#f7fbf9",
                  },
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 1,
                    mb: 1,
                  }}
                >
                  <Typography variant="h6" fontWeight={800} color="#173c2f">
                    {customer.name}
                  </Typography>
                  <Chip
                    size="small"
                    label={msgCount > 0 ? `${msgCount} xabar` : "Chat"}
                    sx={{
                      fontWeight: 700,
                      bgcolor: msgCount > 0 ? "#e8f5e9" : "#f0f2f1",
                      color: msgCount > 0 ? "#1e5b3d" : "#546e63",
                    }}
                  />
                </Box>

                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 2 }}
                >
                  {formatUzPhoneInput(customer.phone) || customer.phone}
                </Typography>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                >
                  <Chip
                    size="small"
                    label={formatMoney(customer.debt || 0)}
                    sx={{
                      fontWeight: 700,
                      bgcolor: hasDebt ? "#fff1e6" : "#e8f5e9",
                      color: hasDebt ? "#b45309" : "#1e5b3d",
                    }}
                  />

                  <Button
                    size="small"
                    variant="contained"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/customers/${customer.id}`);
                    }}
                    sx={{
                      bgcolor: "#1e5b3d",
                      borderRadius: 2,
                      textTransform: "none",
                      fontWeight: 700,
                      "&:hover": { bgcolor: "#17462f" },
                    }}
                  >
                    Profil va Chat
                  </Button>
                </Stack>
              </Paper>
            </Grid>
          );
        })}

        {filteredCustomers.length === 0 && (
          <Grid item xs={12}>
            <Paper elevation={0} sx={{ p: 4, borderRadius: 4, textAlign: "center" }}>
              <Typography color="text.secondary">
                Qidiruv bo‘yicha profil topilmadi
              </Typography>
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
  }
// https://github.com/xushnudxanov5575-cloud/qora-daftar.git