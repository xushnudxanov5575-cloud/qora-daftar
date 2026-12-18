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
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import * as XLSX from "@e965/xlsx";

import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "../utils/textHelpers";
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
  onAddNewDebt,
  onExport,
}) {
  const [sortBy, setSortBy] = useState("name");
  const [sortDirection, setSortDirection] = useState("asc");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [selectedIds, setSelectedIds] = useState([]);
  const debtMetadata = useMemo(
    () =>
      new Map(
        filteredCustomers.map((customer) => {
          const debtSummaries = getCustomerDebtSummaries(customer);
          const dueDates = debtSummaries
            .filter((debt) => Number(debt.remainingAmount) > 0 && debt.dueDate)
            .map((debt) => debt.dueDate)
            .sort();
          return [
            String(customer.id),
            {
              dueDate: dueDates[0] || "",
              overdue: debtSummaries.some(isDebtOverdue),
            },
          ];
        })
      ),
    [filteredCustomers]
  );
  const sortedCustomers = useMemo(() => {
    return [...filteredCustomers].sort((a, b) => {
      const left =
        sortBy === "debt"
          ? Number(a.debt || 0)
          : sortBy === "dueDate"
            ? debtMetadata.get(String(a.id))?.dueDate || ""
            : String(a[sortBy] || "");
      const right =
        sortBy === "debt"
          ? Number(b.debt || 0)
          : sortBy === "dueDate"
            ? debtMetadata.get(String(b.id))?.dueDate || ""
            : String(b[sortBy] || "");
      const result =
        typeof left === "number"
          ? left - right
          : left.localeCompare(right, "uz", { sensitivity: "base" });
      return sortDirection === "asc" ? result : -result;
    });
  }, [debtMetadata, filteredCustomers, sortBy, sortDirection]);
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

  const getSelectedCustomers = () =>
    filteredCustomers.filter((customer) =>
      selectedIds.includes(String(customer.id))
    );

  const prepareBulkReminder = async () => {
    const selected = getSelectedCustomers();
    if (!selected.length) return;
    const text = selected
      .map(
        (customer) =>
          `${customer.name}: joriy qarz ${formatMoney(customer.debt)}`
      )
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      window.alert("Tanlangan mijozlar uchun eslatma matni nusxalandi.");
    } catch {
      window.prompt("Eslatma matnini nusxalang:", text);
    }
  };

  const exportSelectedExcel = () => {
    const selected = getSelectedCustomers();
    if (!selected.length) return;
    const rows = selected.map((customer) => ({
      Mijoz: customer.name,
      Telefon: formatUzPhoneInput(customer.phone) || customer.phone,
      "Qolgan qarz": Number(customer.debt || 0),
    }));
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, sheet, "Tanlangan mijozlar");
    XLSX.writeFile(workbook, "tanlangan-mijozlar.xlsx");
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
    <Paper id="qarzlar" elevation={0} sx={{ p: { xs: 1.5, md: 2.5 } }}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 1.5,
          mb: 2,
        }}
      >
        <Typography variant="h6" color="text.primary">
          Qarzlar va to‘lovlar ({filteredCustomers.length})
        </Typography>
        <Stack
          direction="row"
          spacing={1}
          sx={{ display: { xs: "none", md: "flex" } }}
        >
          <Button
            variant="contained"
            color="warning"
            onClick={onAddNewDebt}
          >
            + Yangi qarz
          </Button>
          <Button variant="outlined" onClick={onExport}>
            Excel eksport
          </Button>
        </Stack>
      </Box>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{
          flexWrap: { xs: "nowrap", md: "wrap" },
          overflowX: { xs: "auto", md: "visible" },
          mb: 1.5,
          pb: 0.5,
          scrollbarWidth: "thin",
        }}
      >
        {filters.map(([value, label]) => (
          <Chip
            key={value}
            clickable
            color={filterStatus === value ? (value === "overdue" ? "error" : "success") : "default"}
            label={`${label} (${countByStatus[value]})`}
            onClick={() => {
              onFilterChange(value);
              setPage(0);
              setSelectedIds([]);
            }}
            sx={{ flexShrink: 0 }}
          >
          </Chip>
        ))}
      </Stack>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr) auto", md: "1fr" },
          gap: 1,
          mb: 2,
        }}
      >
        <TextField
          fullWidth
          placeholder="Ism yoki telefon bo‘yicha qidiring..."
          value={search}
          onChange={(event) => {
            onSearchChange(event.target.value);
            setPage(0);
            setSelectedIds([]);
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
          autoComplete="off"
        />
        <Button
          variant="contained"
          color="warning"
          onClick={onAddNewDebt}
          sx={{ display: { xs: "inline-flex", md: "none" }, whiteSpace: "nowrap" }}
        >
          + Qarz
        </Button>
      </Box>
      {selectedIds.length > 0 && (
        <Stack direction="row" spacing={1} sx={{ mb: 2, alignItems: "center" }}>
          <Typography variant="body2" color="text.secondary">
            {selectedIds.length} ta tanlandi
          </Typography>
          <Button size="small" variant="outlined" onClick={prepareBulkReminder}>
            Eslatma matni
          </Button>
          <Button size="small" variant="outlined" onClick={exportSelectedExcel}>
            Excel
          </Button>
          <Button size="small" color="error" onClick={handleBulkDelete}>
            Tanlanganlarni o‘chirish
          </Button>
        </Stack>
      )}
      <Stack spacing={1.25} sx={{ display: { xs: "flex", md: "none" } }}>
        {visibleCustomers.map((customer) => {
          const overdue = debtMetadata.get(String(customer.id))?.overdue || false;
          const paid = Number(customer.debt || 0) <= 0;
          const dueDate = debtMetadata.get(String(customer.id))?.dueDate || "";
          return (
            <Paper
              key={customer.id}
              variant="outlined"
              sx={{ p: 1.5, borderColor: "divider" }}
            >
              <Stack spacing={1}>
                <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between", alignItems: "center" }}>
                  <Stack direction="row" spacing={0.75} sx={{ minWidth: 0, alignItems: "center" }}>
                    <Checkbox
                      size="small"
                      checked={selectedIds.includes(String(customer.id))}
                      onChange={() => toggleSelection(customer.id)}
                      slotProps={{ input: { "aria-label": `${customer.name}ni tanlash` } }}
                    />
                    <Typography fontWeight={700} sx={{ overflowWrap: "anywhere" }}>
                    {customer.name}
                    </Typography>
                  </Stack>
                  <Chip
                    size="small"
                    color={overdue ? "error" : paid ? "success" : "warning"}
                    label={overdue ? "Muddati o‘tgan" : paid ? "To‘langan" : "Faol"}
                    sx={{ flexShrink: 0 }}
                  />
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ pl: 4.5 }}>
                  <Box
                    component="a"
                    href={`tel:${extractUzLocalDigits(customer.phone)}`}
                    sx={{ color: "inherit", textDecoration: "none" }}
                  >
                    {formatUzPhoneInput(customer.phone) || customer.phone}
                  </Box>
                  {" · Qolgan: "}
                  <Box component="strong" sx={{ color: "text.primary" }}>
                    {formatMoney(customer.debt)}
                  </Box>
                  {dueDate ? ` · Muddat: ${dueDate}` : ""}
                </Typography>
                <Stack direction="row" spacing={1}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() => onOpenProfile(customer)}
                  >
                    To‘lov
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    onClick={() => onOpenProfile(customer)}
                  >
                    Chek
                  </Button>
                </Stack>
                <Stack direction="row" sx={{ justifyContent: "flex-end" }}>
                  <Tooltip title="Yangi qarz qo‘shish">
                    <IconButton
                      aria-label={`${customer.name}ga qarz qo‘shish`}
                      onClick={(event) => onAddDebt(event, customer)}
                    >
                      <AddIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Tahrirlash">
                    <IconButton aria-label={`${customer.name} ma’lumotlarini tahrirlash`} onClick={(event) => onEditCustomer(event, customer)}>
                      <EditIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="O‘chirish">
                    <IconButton aria-label={`${customer.name}ni o‘chirish`} onClick={(event) => onDeleteCustomer(event, customer)} color="error">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Stack>
            </Paper>
          );
        })}
        {sortedCustomers.length === 0 &&
          (customers.length === 0 ? (
            <Paper sx={{ p: 2.5, textAlign: "center" }}>
              <Typography color="text.secondary" sx={{ mb: 1.5 }}>
                Hozircha qarz yozuvi yo‘q.
              </Typography>
              <Button variant="contained" color="warning" onClick={onAddNewDebt}>
                Birinchi qarzni qo‘shish
              </Button>
            </Paper>
          ) : (
            <Typography color="text.secondary" textAlign="center" sx={{ py: 3 }}>
              Qidiruv bo‘yicha mijoz topilmadi
            </Typography>
          ))}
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
                <TableSortLabel active={sortBy === "name"} direction={sortBy === "name" ? sortDirection : "asc"} onClick={() => toggleSort("name")}>Mijoz</TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel active={sortBy === "debt"} direction={sortBy === "debt" ? sortDirection : "desc"} onClick={() => toggleSort("debt")}>Qolgan qarz</TableSortLabel>
              </TableCell>
              <TableCell>
                <TableSortLabel active={sortBy === "dueDate"} direction={sortBy === "dueDate" ? sortDirection : "asc"} onClick={() => toggleSort("dueDate")}>Muddat</TableSortLabel>
              </TableCell>
              <TableCell>Holati</TableCell>
              <TableCell align="right">Amallar</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleCustomers.map((customer) => {
              const overdue = debtMetadata.get(String(customer.id))?.overdue || false;
              return (
                <TableRow
                  key={customer.id}
                  hover
                  onClick={() => onOpenProfile(customer)}
                  sx={{ cursor: "pointer", "&:hover": { backgroundColor: "action.hover" } }}
                >
                  <TableCell padding="checkbox" onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                      size="small"
                      checked={selectedIds.includes(String(customer.id))}
                      onChange={() => toggleSelection(customer.id)}
                      slotProps={{ input: { "aria-label": `${customer.name}ni tanlash` } }}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight={700}>{customer.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {formatUzPhoneInput(customer.phone) || customer.phone}
                      {customer.history?.find((item) => item.type === "debt")?.title
                        ? ` · ${customer.history.find((item) => item.type === "debt").title}`
                        : ""}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography fontWeight={700} color={Number(customer.debt) > 0 ? "warning.main" : "success.main"}>
                      {formatMoney(customer.debt)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {debtMetadata.get(String(customer.id))?.dueDate || "—"}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={overdue ? "error" : Number(customer.debt) > 0 ? "warning" : "success"}
                      label={overdue ? "Muddati o‘tgan" : Number(customer.debt) > 0 ? "Faol" : "To‘langan"}
                    />
                  </TableCell>
                  <TableCell align="right" onClick={(event) => event.stopPropagation()}>
                    <Stack direction="row" spacing={0.5} sx={{ justifyContent: "flex-end", alignItems: "center" }}>
                      <Button size="small" variant="contained" onClick={() => onOpenProfile(customer)}>
                        To‘lov
                      </Button>
                      <Button size="small" variant="outlined" onClick={() => onOpenProfile(customer)}>
                        Chek
                      </Button>
                      <Tooltip title="Yangi qarz qo‘shish">
                        <IconButton size="small" aria-label={`${customer.name}ga qarz qo‘shish`} onClick={(event) => onAddDebt(event, customer)}>
                          <AddIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Tahrirlash">
                        <IconButton size="small" onClick={(event) => onEditCustomer(event, customer)}><EditIcon fontSize="small" /></IconButton>
                      </Tooltip>
                      <Tooltip title="O‘chirish">
                        <IconButton size="small" color="error" onClick={(event) => onDeleteCustomer(event, customer)}><DeleteIcon fontSize="small" /></IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
            {filteredCustomers.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                  {customers.length === 0 ? (
                    <Stack spacing={1} sx={{ alignItems: "center" }}>
                      <Typography color="text.secondary">Hozircha qarz yozuvi yo‘q.</Typography>
                      <Button variant="contained" color="warning" onClick={onAddNewDebt}>
                        Birinchi qarzni qo‘shish
                      </Button>
                    </Stack>
                  ) : (
                    "Qidiruv bo‘yicha mijoz topilmadi"
                  )}
                </TableCell>
              </TableRow>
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
