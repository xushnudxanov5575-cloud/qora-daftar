import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Chip,
  IconButton,
  InputAdornment,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  TableSortLabel,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIosIcon from "@mui/icons-material/ArrowForwardIos";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";

import { extractUzLocalDigits, formatUzPhoneInput } from "../utils/textHelpers";
import { getCustomerDebtSummaries, isDebtOverdue } from "../utils/debtUtils";
import { formatMoney } from "../utils/formatters";

export default function DebtTable({
  customers,
  filteredCustomers,
  activeDebtorCount,
  overdueDebtCount,
  filterStatus,
  onFilterChange,
  search,
  onSearchChange,
  onAddDebt,
  onEditCustomer,
  onDeleteCustomer,
  onDeleteMany,
  onOpenProfile,
}) {
  const [sortBy, setSortBy] = useState("name");
  const [sortDirection, setSortDirection] = useState("asc");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState([]);
  const sortedCustomers = useMemo(() => {
    return [...filteredCustomers].sort((a, b) => {
      const left = sortBy === "debt" ? Number(a.debt || 0) : String(a[sortBy] || "");
      const right = sortBy === "debt" ? Number(b.debt || 0) : String(b[sortBy] || "");
      const result =
        typeof left === "number"
          ? left - right
          : left.localeCompare(right, "uz", { sensitivity: "base" });
      return sortDirection === "asc" ? result : -result;
    });
  }, [filteredCustomers, sortBy, sortDirection]);
  const safePage = Math.min(page, Math.max(0, Math.ceil(sortedCustomers.length / rowsPerPage) - 1));
  const visibleCustomers = sortedCustomers.slice(
    safePage * rowsPerPage,
    safePage * rowsPerPage + rowsPerPage
  );
  const visibleIds = visibleCustomers.map((customer) => String(customer.id));
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDirection((direction) => (direction === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortDirection(field === "debt" ? "desc" : "asc");
    }
  };

  const toggleSelection = (id) => {
    const key = String(id);
    setSelectedIds((previous) =>
      previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key]
    );
  };

  const handleBulkDelete = () => {
    const selected = selectedIds.filter((id) =>
      filteredCustomers.some((customer) => String(customer.id) === id)
    );
    if (!selected.length) return;
    if (!window.confirm(`${selected.length} ta mijozni o‘chirishni tasdiqlaysizmi?`)) return;
    onDeleteMany?.(selected);
    setSelectedIds([]);
  };

  const countByStatus = {
    all: customers.length,
    active: activeDebtorCount,
    overdue: overdueDebtCount,
    paid: customers.length - activeDebtorCount,
  };
  const filters = [
    ["all", "Barchasi"],
    ["active", "Faol qarzlar"],
    ["overdue", "Muddati o‘tganlar"],
    ["paid", "To‘langanlar"],
  ];

  return (
    <Paper elevation={0} sx={{ p: 2, borderRadius: 4 }}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mb: 2 }}>
        {filters.map(([value, label]) => (
          <Button
            key={value}
            size="small"
            variant={filterStatus === value ? "contained" : "outlined"}
            onClick={() => {
              onFilterChange(value);
              setPage(0);
              setSelectedIds([]);
            }}
            sx={{
              borderRadius: 2.5,
              borderColor: value === "overdue" ? "#c62828" : "#1e5b3d",
              color:
                filterStatus === value
                  ? "white"
                  : value === "overdue"
                    ? "#c62828"
                    : "#1e5b3d",
              bgcolor:
                filterStatus === value
                  ? value === "overdue"
                    ? "#c62828"
                    : "#173c2f"
                  : "transparent",
              "&:hover": {
                bgcolor: filterStatus === value ? "#17462f" : "#f0f7f3",
              },
            }}
          >
            {label} ({countByStatus[value]})
          </Button>
        ))}
      </Stack>
      <TextField
        fullWidth
        placeholder="Ism (lotin/kirill) yoki telefon bo‘yicha qidiring..."
        value={search}
        onChange={(event) => {
          onSearchChange(event.target.value);
          setPage(0);
          setSelectedIds([]);
        }}
        sx={{
          mb: 2,
          "& .MuiInputBase-root": {
            minHeight: { xs: 56, sm: 58, md: 60 },
            borderRadius: 3,
          },
          "& .MuiInputBase-input": {
            px: 1,
            py: { xs: 1.6, sm: 1.8 },
            fontSize: { xs: "0.95rem", sm: "1rem" },
            fontWeight: 500,
          },
        }}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon />
              </InputAdornment>
            ),
          },
        }}
      />
      {selectedIds.length > 0 && (
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary">
            {selectedIds.length} ta tanlandi
          </Typography>
          <Button size="small" color="error" onClick={handleBulkDelete}>
            Tanlanganlarni o‘chirish
          </Button>
        </Stack>
      )}
      <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
        {visibleCustomers.map((customer) => {
          const overdue = getCustomerDebtSummaries(customer).some(isDebtOverdue);
          return (
            <Paper
              key={customer.id}
              variant="outlined"
              sx={{ p: 1.5, borderRadius: 3, borderColor: "#e1e9e4" }}
            >
              {overdue && (
                <Chip
                  label="Muddati o‘tgan"
                  size="small"
                  color="error"
                  sx={{ mb: 1, fontWeight: 700 }}
                />
              )}
              <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                <Checkbox
                  size="small"
                  checked={selectedIds.includes(String(customer.id))}
                  onChange={() => toggleSelection(customer.id)}
                  slotProps={{ input: { "aria-label": `${customer.name}ni tanlash` } }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={700} sx={{ overflowWrap: "anywhere" }}>
                    {customer.name}
                  </Typography>
                  <Typography
                    component="a"
                    href={`tel:${extractUzLocalDigits(customer.phone)}`}
                    color="text.secondary"
                    sx={{ display: "inline-block", mt: 0.5, fontSize: "0.9rem", textDecoration: "none" }}
                  >
                    {formatUzPhoneInput(customer.phone) || customer.phone}
                  </Typography>
                </Box>
                <Chip
                  label={formatMoney(customer.debt)}
                  size="small"
                  sx={{
                    flexShrink: 0,
                    maxWidth: "48%",
                    fontWeight: 700,
                    bgcolor: Number(customer.debt) > 0 ? "#fff1e6" : "#e8f5e9",
                    color: Number(customer.debt) > 0 ? "#b45309" : "#1e5b3d",
                    "& .MuiChip-label": { overflow: "hidden", textOverflow: "ellipsis" },
                  }}
                />
              </Stack>
              <Stack direction="row" spacing={0.5} sx={{ alignItems: "center", mt: 1.25, pt: 1, borderTop: "1px solid #edf1ee" }}>
                <Button
                  size="small"
                  variant="contained"
                  onClick={(event) => onAddDebt(event, customer)}
                  sx={{ flexGrow: 1, bgcolor: "#b45309", borderRadius: 2, fontWeight: 700, textTransform: "none", "&:hover": { bgcolor: "#92400e" } }}
                >
                  + Qarz qo‘shish
                </Button>
                <Tooltip title="Tahrirlash">
                  <IconButton aria-label={`${customer.name} ma’lumotlarini tahrirlash`} onClick={(event) => onEditCustomer(event, customer)} sx={{ color: "#1e5b3d" }}>
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="O‘chirish">
                  <IconButton aria-label={`${customer.name}ni o‘chirish`} onClick={(event) => onDeleteCustomer(event, customer)} sx={{ color: "#c62828" }}>
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Profilni ochish">
                  <IconButton aria-label={`${customer.name} profilini ochish`} onClick={() => onOpenProfile(customer)} sx={{ color: "#789087" }}>
                    <ArrowForwardIosIcon sx={{ fontSize: 15 }} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Paper>
          );
        })}
        {sortedCustomers.length === 0 && (
          <Typography color="text.secondary" textAlign="center" sx={{ py: 3 }}>
            Qarzdor topilmadi
          </Typography>
        )}
      </Stack>
      <TableContainer sx={{ display: { xs: "none", md: "block" } }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allVisibleSelected}
                  indeterminate={selectedIds.length > 0 && !allVisibleSelected}
                  onChange={(event) => {
                    if (event.target.checked) {
                      setSelectedIds((previous) => [...new Set([...previous, ...visibleIds])]);
                    } else {
                      setSelectedIds((previous) => previous.filter((id) => !visibleIds.includes(id)));
                    }
                  }}
                  slotProps={{ input: { "aria-label": "Joriy sahifadagi mijozlarni tanlash" } }}
                />
              </TableCell>
              <TableCell>
                <TableSortLabel active={sortBy === "name"} direction={sortBy === "name" ? sortDirection : "asc"} onClick={() => toggleSort("name")}>Qarzdor</TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel active={sortBy === "phone"} direction={sortBy === "phone" ? sortDirection : "asc"} onClick={() => toggleSort("phone")}>Telefon</TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel active={sortBy === "debt"} direction={sortBy === "debt" ? sortDirection : "desc"} onClick={() => toggleSort("debt")}>Qolgan qarz</TableSortLabel>
              </TableCell>
              <TableCell align="right">Amallar</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleCustomers.map((customer) => {
              const overdue = getCustomerDebtSummaries(customer).some(isDebtOverdue);
              return (
                <TableRow
                  key={customer.id}
                  hover
                  onClick={() => onOpenProfile(customer)}
                  sx={{ cursor: "pointer", "&:hover": { backgroundColor: "#f0f7f3" } }}
                >
                  <TableCell padding="checkbox" onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                      size="small"
                      checked={selectedIds.includes(String(customer.id))}
                      onChange={() => toggleSelection(customer.id)}
                      slotProps={{ input: { "aria-label": `${customer.name}ni tanlash` } }}
                    />
                  </TableCell>
                  <TableCell><Typography fontWeight={700}>{customer.name}</Typography></TableCell>
                  <TableCell>{formatUzPhoneInput(customer.phone) || customer.phone}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
                      <Chip
                        label={formatMoney(customer.debt)}
                        sx={{ fontWeight: 700, backgroundColor: Number(customer.debt) > 0 ? "#fff1e6" : "#e8f5e9", color: Number(customer.debt) > 0 ? "#b45309" : "#1e5b3d" }}
                      />
                      {overdue && <Chip size="small" label="Muddati o‘tgan" color="error" />}
                    </Stack>
                  </TableCell>
                  <TableCell align="right" onClick={(event) => event.stopPropagation()}>
                    <Stack direction="row" spacing={0.8} sx={{ justifyContent: "flex-end", alignItems: "center" }}>
                      <Button size="small" variant="contained" onClick={(event) => onAddDebt(event, customer)} sx={{ bgcolor: "#b45309", borderRadius: 2, fontWeight: 700, textTransform: "none", px: 1.5, "&:hover": { bgcolor: "#92400e" } }}>
                        + Qarz qo‘shish
                      </Button>
                      <Tooltip title="Tahrirlash">
                        <IconButton size="small" onClick={(event) => onEditCustomer(event, customer)} sx={{ color: "#1e5b3d" }}><EditIcon fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="O‘chirish">
                        <IconButton size="small" onClick={(event) => onDeleteCustomer(event, customer)} sx={{ color: "#c62828" }}><DeleteIcon fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="Profil">
                        <IconButton size="small" onClick={() => onOpenProfile(customer)}><ArrowForwardIosIcon sx={{ fontSize: 15, color: "#789087" }} /></IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredCustomers.length === 0 && (
              <TableRow><TableCell colSpan={5} align="center">Qarzdor topilmadi</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={sortedCustomers.length}
        page={safePage}
        onPageChange={(_event, nextPage) => setPage(nextPage)}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={(event) => {
          setRowsPerPage(Number(event.target.value));
          setPage(0);
        }}
        rowsPerPageOptions={[5, 10, 25, 50]}
        labelRowsPerPage="Sahifadagi qatorlar:"
        labelDisplayedRows={({ from, to, count }) => `${from}–${to} / ${count}`}
      />
    </Paper>
  );
}
