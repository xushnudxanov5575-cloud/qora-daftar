import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import * as XLSX from "@e965/xlsx";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Stack,
  Alert,
  Divider,
  FormControlLabel,
  Switch,
} from "@mui/material";

import BackupIcon from "@mui/icons-material/Backup";
import RestoreIcon from "@mui/icons-material/Restore";
import FileDownloadIcon from "@mui/icons-material/FileDownload";
import DeleteIcon from "@mui/icons-material/Delete";
import { encodeSecret } from "../utils/textHelpers";
import { saveSharedSettings } from "../lib/cloudState";
import { getCustomerDebtSummaries } from "../utils/debtUtils";
import { api, STORAGE_KEYS } from "../utils/storage";
import { formatDate } from "../utils/formatters";
import { adminCredentialsSchema } from "../utils/validation";
import { logError } from "../utils/logger.js";
import { logActivity } from "../utils/auditLog";

export default function Settings({
  customers,
  setCustomers,
  shopName,
  setShopName,
  adminCredentials,
  setAdminCredentials,
  onUpdateAdminCredentials,
  customerAccounts = [],
  messages = [],
  onRestoreBackup,
  onClearCustomers,
  darkMode = false,
  setDarkMode,
}) {
  const { hash } = useLocation();
  const [tempShopName, setTempShopName] = useState(shopName);
  const [shopNameDirty, setShopNameDirty] = useState(false);
  const [savedAlert, setSavedAlert] = useState(false);

  const [newAdminLogin, setNewAdminLogin] = useState(
    adminCredentials?.login || "admin"
  );
  const [adminLoginDirty, setAdminLoginDirty] = useState(false);
  const [newAdminPassword, setNewAdminPassword] = useState(
    ""
  );
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");
  const [credSaved, setCredSaved] = useState(false);
  const [credError, setCredError] = useState("");
  const [credentialsSaving, setCredentialsSaving] = useState(false);
  const [auditEntries, setAuditEntries] = useState([]);
  const [auditError, setAuditError] = useState("");
  const [mfaEnabled, setMfaEnabled] = useState(
    Boolean(adminCredentials?.mfaEnabled)
  );
  const [trustRules, setTrustRules] = useState(
    adminCredentials?.trustRules || {
      attentionOverdueDays: 7,
      attentionOverdueCount: 1,
      riskyOverdueDays: 30,
      riskyOverdueCount: 3,
    }
  );
  const [sellerName, setSellerName] = useState("");
  const [sellerLogin, setSellerLogin] = useState("");
  const [sellerPassword, setSellerPassword] = useState("");
  const [sellerError, setSellerError] = useState("");
  const [auditActionFilter, setAuditActionFilter] = useState("");
  const [auditActorFilter, setAuditActorFilter] = useState("");
  const [auditDateFilter, setAuditDateFilter] = useState("");

  useEffect(() => {
    if (hash !== "#faoliyat-jurnali") return;
    document.getElementById("faoliyat-jurnali")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [hash]);

  useEffect(() => {
    let cancelled = false;
    api
      .get(STORAGE_KEYS.auditLog)
      .then((entries) => {
        if (!cancelled) setAuditEntries(Array.isArray(entries) ? entries : []);
      })
      .catch((error) => {
        logError(error, { area: "audit-log-load" });
        if (!cancelled) setAuditError("Faoliyat jurnalini yuklab bo‘lmadi.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredAuditEntries = useMemo(() => {
    const actionText = auditActionFilter.trim().toLowerCase();
    const actorText = auditActorFilter.trim().toLowerCase();
    return auditEntries.filter((entry) => {
      const actionMatch =
        !actionText ||
        String(entry.action || "").toLowerCase().includes(actionText);
      const actorMatch =
        !actorText ||
        String(entry.actor || "").toLowerCase().includes(actorText);
      const dateMatch =
        !auditDateFilter ||
        String(entry.createdAt || "").slice(0, 10) === auditDateFilter;
      return actionMatch && actorMatch && dateMatch;
    });
  }, [auditEntries, auditActionFilter, auditActorFilter, auditDateFilter]);

  const handleSaveShopName = () => {
    const clean = (shopNameDirty ? tempShopName : shopName).trim() || "Qora Daftar";
    setShopName(clean);
    setShopNameDirty(false);
    saveSharedSettings({ shopName: clean, adminCredentials }).catch((error) => {
      logError(error, { area: "shop-settings-save" });
    });
    setSavedAlert(true);
    setTimeout(() => setSavedAlert(false), 3000);
  };

  const handleSaveAdminCredentials = async () => {
    const validation = adminCredentialsSchema.safeParse({
      login: adminLoginDirty ? newAdminLogin : adminCredentials?.login || "admin",
      password: newAdminPassword,
      confirmPassword: confirmAdminPassword,
    });
    if (!validation.success) {
      setCredError(validation.error.issues[0]?.message);
      return;
    }
    const { login: cleanLogin, password: cleanPass } = validation.data;

    setCredentialsSaving(true);
    try {
      const updated = {
        ...adminCredentials,
        login: cleanLogin,
        passwordHash: await encodeSecret(cleanPass),
        mfaEnabled,
        trustRules,
      };
      delete updated.password;
      (onUpdateAdminCredentials || setAdminCredentials)(updated);
      setAdminLoginDirty(false);
      setNewAdminPassword("");
      setConfirmAdminPassword("");
      saveSharedSettings({ shopName, adminCredentials: updated }).catch((error) => {
        logError(error, { area: "admin-settings-save" });
      });
      void logActivity(
        "Admin kirish sozlamalari o‘zgartirildi",
        { login: cleanLogin, mfaEnabled: Boolean(mfaEnabled) },
        "Admin"
      );
      setCredError("");
      setCredSaved(true);
      setTimeout(() => setCredSaved(false), 3000);
    } catch (error) {
      logError(error, { area: "admin-password-hash" });
      setCredError("Parolni xavfsiz saqlab bo‘lmadi. Qayta urinib ko‘ring.");
    } finally {
      setCredentialsSaving(false);
    }
  };

  const handleAddSeller = async () => {
    const name = sellerName.trim();
    const login = sellerLogin.trim();
    if (name.length < 2 || login.length < 2 || sellerPassword.length < 8) {
      setSellerError("Xodim ismi, logini va kamida 8 belgi parolini kiriting.");
      return;
    }
    const sellers = Array.isArray(adminCredentials?.sellers)
      ? adminCredentials.sellers
      : [];
    if (sellers.some((seller) => String(seller.login).toLowerCase() === login.toLowerCase())) {
      setSellerError("Bu seller loginidan foydalanilgan.");
      return;
    }
    try {
      const updated = {
        ...adminCredentials,
        sellers: [
          ...sellers,
          {
            id: `seller-${Date.now()}`,
            name,
            login,
            passwordHash: await encodeSecret(sellerPassword),
            role: "seller",
          },
        ],
      };
      (onUpdateAdminCredentials || setAdminCredentials)(updated);
      saveSharedSettings({ shopName, adminCredentials: updated }).catch((error) => {
        logError(error, { area: "seller-settings-save" });
      });
      void logActivity("Seller qo‘shildi", { sellerName: name, sellerLogin: login }, "Admin");
      setSellerName("");
      setSellerLogin("");
      setSellerPassword("");
      setSellerError("");
    } catch (error) {
      logError(error, { area: "seller-password-hash" });
      setSellerError("Seller akkauntini saqlab bo‘lmadi.");
    }
  };

  const handleRemoveSeller = (sellerId) => {
    if (!window.confirm("Bu seller akkauntini o‘chirishni tasdiqlaysizmi?")) return;
    const sellers = (adminCredentials?.sellers || []).filter(
      (seller) => seller.id !== sellerId
    );
    const updated = { ...adminCredentials, sellers };
    (onUpdateAdminCredentials || setAdminCredentials)(updated);
    saveSharedSettings({ shopName, adminCredentials: updated }).catch((error) => {
      logError(error, { area: "seller-settings-remove" });
    });
    void logActivity("Seller o‘chirildi", { sellerId }, "Admin");
  };

  const exportBackup = () => {
    const backup = {
      project: shopName,
      version: 2,
      createdAt: new Date().toISOString(),
      customers,
      debts: customers.flatMap((customer) =>
        getCustomerDebtSummaries(customer).map((debt) => ({
          ...debt,
          customerId: customer.id,
        }))
      ),
      customerAccounts: customerAccounts.map((account) => {
        const safeAccount = { ...account };
        delete safeAccount.passwordHash;
        delete safeAccount.password;
        return safeAccount;
      }),
      messages,
      shopName,
      adminCredentials: {
        name: adminCredentials?.name,
        login: adminCredentials?.login,
      },
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qora-daftar-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const importBackup = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const importedCustomers = Array.isArray(data) ? data : data.customers;

        if (!Array.isArray(importedCustomers)) {
          throw new Error("Noto‘g‘ri fayl");
        }

        if (
          window.confirm(
            "Hozirgi barcha ma'lumotlar zaxira fayl bilan almashtiriladi. Davom etasizmi?"
          )
        ) {
          if (onRestoreBackup) {
            onRestoreBackup(data);
          } else {
            setCustomers(importedCustomers);
          }
          alert("Ma'lumotlar muvaffaqiyatli tiklandi!");
        }
      } catch {
        alert("Fayl noto‘g‘ri yoki buzilgan!");
      }
      event.target.value = "";
    };
    reader.readAsText(file);
  };

  const exportExcel = () => {
    const rows = customers.map((c, index) => ({
      "T/r": index + 1,
      "Qarzdor ismi": c.name,
      "Telefon raqami": c.phone,
      "Qolgan qarz (so‘m)": Number(c.debt || 0),
    }));

    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(workbook, sheet, "Qarzdorlar");
    XLSX.writeFile(
      workbook,
      `qora-daftar-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  const handleClearAll = () => {
    if (
      window.confirm(
        "DIQQAT! Barcha qarzdorlar va qarz tarixi butunlay o‘chiriladi. Rostdan ham tozalaysizmi?"
      )
    ) {
      if (onClearCustomers) onClearCustomers();
      else {
        setCustomers([]);
        alert("Barcha ma'lumotlar tozalandi.");
      }
    }
  };

  return (
    <Box sx={{ p: 0, maxWidth: 900 }}>
      <Typography variant="h4" color="text.primary" sx={{ mb: 0.5 }}>
        Sozlamalar
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Admin xavfsizligi, do‘kon ma’lumotlari va zaxira nusxalar
      </Typography>

      <Paper sx={{ p: { xs: 1.75, md: 2.5 }, mb: 2 }}>
        <Typography variant="h6" color="text.primary" sx={{ mb: 1 }}>
          Ko‘rinish
        </Typography>
        <FormControlLabel
          control={
            <Switch
              checked={darkMode}
              onChange={(event) => setDarkMode?.(event.target.checked)}
            />
          }
          label="Tungi rejim"
        />
      </Paper>

      {/* Admin login va paroli */}
      <Paper sx={{ p: { xs: 1.75, md: 2.5 }, mb: 2 }}>
        <Typography variant="h6" color="text.primary" sx={{ mb: 2 }}>
          Admin kirish paroli (Xavfsizlik)
        </Typography>

        <Stack spacing={2}>
          <TextField
            fullWidth
            label="Admin login"
            value={adminLoginDirty ? newAdminLogin : adminCredentials?.login || "admin"}
            onChange={(e) => {
              setNewAdminLogin(e.target.value);
              setAdminLoginDirty(true);
            }}
            autoComplete="username"
          />
          <TextField
            fullWidth
            type="password"
            label="Yangi admin parol (kamida 8 ta belgi)"
            value={newAdminPassword}
            onChange={(e) => setNewAdminPassword(e.target.value)}
            autoComplete="new-password"
          />
          <TextField
            fullWidth
            type="password"
            label="Yangi parolni takrorlang"
            value={confirmAdminPassword}
            onChange={(e) => setConfirmAdminPassword(e.target.value)}
            autoComplete="new-password"
          />
          <FormControlLabel
            control={
              <Switch
                checked={mfaEnabled}
                onChange={(event) => setMfaEnabled(event.target.checked)}
              />
            }
            label="Admin uchun ikki bosqichli tasdiq (Supabase TOTP)"
          />
          {mfaEnabled && (
            <Alert severity="info">
              Yoqilganda admin kirishida Supabase MFA faktori talab qilinadi.
              Supabase Auth loyihasida TOTP providerini faollashtirishni unutmang.
            </Alert>
          )}
          <Divider />
          <Typography fontWeight={800}>Ishonch reytingi qoidalari</Typography>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField
              type="number"
              label="Diqqat: kechikish kunlari"
              value={trustRules.attentionOverdueDays}
              onChange={(event) =>
                setTrustRules((previous) => ({
                  ...previous,
                  attentionOverdueDays: Number(event.target.value) || 0,
                }))
              }
              fullWidth
              inputProps={{ inputMode: "numeric", min: 0 }}
            />
            <TextField
              type="number"
              label="Diqqat: kechikishlar soni"
              value={trustRules.attentionOverdueCount}
              onChange={(event) =>
                setTrustRules((previous) => ({
                  ...previous,
                  attentionOverdueCount: Number(event.target.value) || 0,
                }))
              }
              fullWidth
              inputProps={{ inputMode: "numeric", min: 0 }}
            />
            <TextField
              type="number"
              label="Xavfli: kunlar"
              value={trustRules.riskyOverdueDays}
              onChange={(event) =>
                setTrustRules((previous) => ({
                  ...previous,
                  riskyOverdueDays: Number(event.target.value) || 0,
                }))
              }
              fullWidth
              inputProps={{ inputMode: "numeric", min: 0 }}
            />
            <TextField
              type="number"
              label="Xavfli: soni"
              value={trustRules.riskyOverdueCount}
              onChange={(event) =>
                setTrustRules((previous) => ({
                  ...previous,
                  riskyOverdueCount: Number(event.target.value) || 0,
                }))
              }
              fullWidth
              inputProps={{ inputMode: "numeric", min: 0 }}
            />
          </Stack>
          <Button
            variant="contained"
            onClick={handleSaveAdminCredentials}
            disabled={credentialsSaving}
            sx={{
              alignSelf: "flex-start",
              bgcolor: "primary.main",
              px: 3,
              borderRadius: 2.5,
              fontWeight: 700,
            }}
          >
            {credentialsSaving ? "Saqlanmoqda..." : "Login va parolni saqlash"}
          </Button>
        </Stack>

        {credError && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {credError}
          </Alert>
        )}
        {credSaved && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Yangi admin login va paroli saqlandi!
          </Alert>
        )}
      </Paper>

      <Paper sx={{ p: { xs: 1.75, md: 2.5 }, mb: 2 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Xodimlar — Seller
        </Typography>
        <Stack spacing={1.5}>
          <TextField
            fullWidth
            label="Xodim ismi"
            value={sellerName}
            onChange={(event) => setSellerName(event.target.value)}
            autoComplete="name"
          />
          <TextField
            fullWidth
            label="Seller login"
            value={sellerLogin}
            onChange={(event) => setSellerLogin(event.target.value)}
            autoComplete="username"
          />
          <TextField
            fullWidth
            type="password"
            label="Seller paroli (kamida 8 belgi)"
            value={sellerPassword}
            onChange={(event) => setSellerPassword(event.target.value)}
            autoComplete="new-password"
          />
          {sellerError && <Alert severity="error">{sellerError}</Alert>}
          <Button variant="contained" onClick={handleAddSeller} sx={{ alignSelf: "flex-start" }}>
            Seller qo‘shish
          </Button>
          {(adminCredentials?.sellers || []).map((seller) => (
            <Stack
              key={seller.id}
              direction="row"
              spacing={1}
              sx={{ justifyContent: "space-between", alignItems: "center" }}
            >
              <Typography>
                {seller.name} · {seller.login}
              </Typography>
              <Button
                size="small"
                color="error"
                onClick={() => handleRemoveSeller(seller.id)}
              >
                O‘chirish
              </Button>
            </Stack>
          ))}
        </Stack>
      </Paper>

      {/* Do'kon nomi */}
      <Paper sx={{ p: { xs: 1.75, md: 2.5 }, mb: 2 }}>
        <Typography variant="h6" color="text.primary" sx={{ mb: 2 }}>
          Do‘kon nomi
        </Typography>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <TextField
            fullWidth
            label="Sarlavha"
            value={shopNameDirty ? tempShopName : shopName}
            onChange={(e) => {
              setTempShopName(e.target.value);
              setShopNameDirty(true);
            }}
            autoComplete="organization"
          />
          <Button
            variant="contained"
            onClick={handleSaveShopName}
            sx={{
              bgcolor: "secondary.main",
            }}
          >
            Saqlash
          </Button>
        </Stack>

        {savedAlert && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Do‘kon nomi saqlandi!
          </Alert>
        )}
      </Paper>

      {/* Ma'lumotlar eksporti va zaxira */}
      <Paper sx={{ p: { xs: 1.75, md: 2.5 }, mb: 2 }}>
        <Typography variant="h6" color="text.primary" sx={{ mb: 1 }}>
          Zaxira nusxa va Excel
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Ma’lumotlaringizni kompyuteringizga yuklab oling yoki zaxiradan
          qayta tiklang.
        </Typography>
        <Alert severity="info" sx={{ mb: 2 }}>
          Xavfsizlik uchun admin va mijoz parollarining xeshlari JSON zaxiraga
          kiritilmaydi. Tiklashda mavjud akkaunt parollari joriy qurilmadan saqlanadi.
        </Alert>

        <Stack
          direction="row"
          spacing={1.5}
          useFlexGap
          sx={{ flexWrap: "wrap" }}
        >
          <Button
            variant="outlined"
            startIcon={<BackupIcon />}
            onClick={exportBackup}
            color="secondary"
          >
            JSON zaxira olish
          </Button>

          <Button
            component="label"
            variant="outlined"
            startIcon={<RestoreIcon />}
            color="secondary"
          >
            JSON zaxiradan tiklash
            <input
              hidden
              type="file"
              accept=".json,application/json"
              onChange={importBackup}
            />
          </Button>

          <Button
            variant="outlined"
            startIcon={<FileDownloadIcon />}
            onClick={exportExcel}
            color="secondary"
          >
            Excel yuklab olish
          </Button>
        </Stack>
      </Paper>

      <Paper id="faoliyat-jurnali" sx={{ p: { xs: 1.75, md: 2.5 }, mb: 2 }}>
        <Typography variant="h6" color="text.primary" sx={{ mb: 1 }}>
          Faoliyat jurnali
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Admin va mijoz amallari qurilmada saqlanadi; oxirgi 500 ta yozuv ko‘rsatiladi.
        </Typography>
        {auditError && <Alert severity="error">{auditError}</Alert>}
        <Stack direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ mb: 2 }}>
          <TextField
            size="small"
            label="Amal turi"
            value={auditActionFilter}
            onChange={(event) => setAuditActionFilter(event.target.value)}
            fullWidth
            inputProps={{ "aria-label": "Amal turi bo‘yicha jurnalni filterlash" }}
          />
          <TextField
            size="small"
            label="Foydalanuvchi"
            value={auditActorFilter}
            onChange={(event) => setAuditActorFilter(event.target.value)}
            fullWidth
            inputProps={{ "aria-label": "Foydalanuvchi bo‘yicha jurnalni filterlash" }}
          />
          <TextField
            size="small"
            label="Sana"
            type="date"
            value={auditDateFilter}
            onChange={(event) => setAuditDateFilter(event.target.value)}
            fullWidth
            slotProps={{ inputLabel: { shrink: true } }}
            inputProps={{ "aria-label": "Sana bo‘yicha jurnalni filterlash" }}
          />
        </Stack>
        {!auditError && auditEntries.length === 0 && (
          <Typography color="text.secondary">Hozircha jurnal yozuvlari yo‘q.</Typography>
        )}
        {!auditError && auditEntries.length > 0 && filteredAuditEntries.length === 0 && (
          <Typography color="text.secondary">
            Tanlangan filtrlar bo‘yicha jurnal yozuvi topilmadi.
          </Typography>
        )}
        <Stack spacing={1}>
          {filteredAuditEntries.map((entry) => (
            <Box
              key={entry.id}
              sx={{ p: 1.25, borderRadius: 2, bgcolor: "action.hover" }}
            >
              <Typography fontWeight={700}>
                {entry.action} · {entry.actor}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatDate(entry.createdAt)}{" "}
                {entry.details && Object.keys(entry.details).length > 0
                  ? `· ${Object.entries(entry.details)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(" · ")}`
                  : ""}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Paper>

      {/* Xavfli hudud */}
      <Paper sx={{ p: { xs: 1.75, md: 2.5 } }}>
        <Typography variant="h6" color="error.main" sx={{ mb: 1 }}>
          Ma’lumotlarni tozalash
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          Ro‘yxatni noldan boshlash uchun barcha qarzdorlarni o‘chirish.
        </Typography>
        <Divider sx={{ mb: 2 }} />
        <Button
          variant="outlined"
          color="error"
          startIcon={<DeleteIcon />}
          onClick={handleClearAll}
          sx={{ borderRadius: 2.5, fontWeight: 700 }}
        >
          Barcha ma’lumotlarni o‘chirish
        </Button>
      </Paper>
    </Box>
  );
}