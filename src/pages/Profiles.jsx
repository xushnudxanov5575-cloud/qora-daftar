import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Paper,
  TextField,
  InputAdornment,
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
import { formatMoney } from "../utils/formatters";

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
    <Box sx={{ p: 0, maxWidth: 1080 }}>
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
          <Typography variant="h4" color="text.primary">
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
            bgcolor: "success.light",
            color: "success.dark",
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
          autoComplete="off"
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            md: "repeat(3, minmax(0, 1fr))",
          },
          gap: 2.5,
        }}
      >
        {filteredCustomers.map((customer) => {
          const msgCount = getCustomerMessagesCount(customer);
          const hasDebt = Number(customer.debt || 0) > 0;

          return (
            <Paper
                key={customer.id}
                elevation={0}
                onClick={() => navigate(`/customers/${customer.id}`)}
                sx={{
                  p: 2.5,
                  borderRadius: 4,
                  cursor: "pointer",
                  border: 1,
                  borderColor: "divider",
                  transition: "all 0.15s ease",
                  "&:hover": {
                    borderColor: "secondary.main",
                    bgcolor: "action.hover",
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
                  <Typography variant="h6" color="text.primary">
                    {customer.name}
                  </Typography>
                  <Chip
                    size="small"
                    label={msgCount > 0 ? `${msgCount} xabar` : "Chat"}
                    sx={{
                      fontWeight: 700,
                      bgcolor: msgCount > 0 ? "success.light" : "custom.neutral",
                      color: msgCount > 0 ? "success.dark" : "text.secondary",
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
                  sx={{ justifyContent: "space-between", alignItems: "center" }}
                >
                  <Chip
                    size="small"
                    label={formatMoney(customer.debt || 0)}
                    sx={{
                      fontWeight: 700,
                      bgcolor: hasDebt ? "warning.light" : "success.light",
                      color: hasDebt ? "warning.main" : "success.dark",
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
                      color: "secondary",
                    }}
                  >
                    Profil va Chat
                  </Button>
                </Stack>
            </Paper>
          );
        })}

        {filteredCustomers.length === 0 && (
            <Paper elevation={0} sx={{ p: 4, borderRadius: 4, textAlign: "center", gridColumn: "1 / -1" }}>
              <Typography color="text.secondary">
                Qidiruv bo‘yicha profil topilmadi
              </Typography>
            </Paper>
        )}
      </Box>
    </Box>
  );
  }
// https://github.com/xushnudxanov5575-cloud/qora-daftar.git