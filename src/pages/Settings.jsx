import { useEffect, useState } from "react";
import * as XLSX from "xlsx";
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

  useEffect(() => {
    let cancelled = false;
    api
      .get(STORAGE_KEYS.auditLog)
      .then((entries) => {
        if (!cancelled) setAuditEntries(Array.isArray(entries) ? entries : []);
      })
      .catch((error) => {
        console.error("Faoliyat jurnalini o‘qishda xatolik:", error);
        if (!cancelled) setAuditError("Faoliyat jurnalini yuklab bo‘lmadi.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveShopName = () => {
    const clean = (shopNameDirty ? tempShopName : shopName).trim() || "Qora Daftar";
    setShopName(clean);
    setShopNameDirty(false);
    saveSharedSettings({ shopName: clean, adminCredentials }).catch((error) => {
      console.error("Umumiy do‘kon sozlamalarini saqlashda xatolik:", error);
    });
    setSavedAlert(true);
    setTimeout(() => setSavedAlert(false), 3000);
  };

  const handleSaveAdminCredentials = async () => {
    const cleanLogin = (
      adminLoginDirty ? newAdminLogin : adminCredentials?.login || "admin"
    ).trim();
    const cleanPass = newAdminPassword.trim();

    if (!cleanLogin || cleanPass.length < 8) {
      setCredError("Login bo‘sh bo‘lmasin, parol esa kamida 8 ta belgidan iborat bo‘lsin");
      return;
    }
    if (cleanPass === "admin123") {
      setCredError("Standart admin parolidan boshqa parol tanlang");
      return;
    }
    if (cleanPass !== confirmAdminPassword.trim()) {
      setCredError("Yangi parollar mos kelmadi");
      return;
    }

    setCredentialsSaving(true);
    try {
      const updated = {
        ...adminCredentials,
        login: cleanLogin,
        passwordHash: await encodeSecret(cleanPass),
      };
      delete updated.password;
      (onUpdateAdminCredentials || setAdminCredentials)(updated);
      setAdminLoginDirty(false);
      setNewAdminPassword("");
      setConfirmAdminPassword("");
      saveSharedSettings({ shopName, adminCredentials: updated }).catch((error) => {
        console.error("Umumiy admin sozlamalarini saqlashda xatolik:", error);
      });
      setCredError("");
      setCredSaved(true);
      setTimeout(() => setCredSaved(false), 3000);
    } catch (error) {
      console.error("Admin parolini xeshlashda xatolik:", error);
      setCredError("Parolni xavfsiz saqlab bo‘lmadi. Qayta urinib ko‘ring.");
    } finally {
      setCredentialsSaving(false);
    }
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
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 720 }}>
      <Typography variant="h4" fontWeight={800} color="#173c2f" sx={{ mb: 0.5 }}>
        Sozlamalar
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Admin xavfsizligi, do‘kon ma’lumotlari va zaxira nusxalar
      </Typography>

      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 1 }}>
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
      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 2 }}>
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
          />
          <TextField
            fullWidth
            type="password"
            label="Yangi admin parol (kamida 8 ta belgi)"
            value={newAdminPassword}
            onChange={(e) => setNewAdminPassword(e.target.value)}
          />
          <TextField
            fullWidth
            type="password"
            label="Yangi parolni takrorlang"
            value={confirmAdminPassword}
            onChange={(e) => setConfirmAdminPassword(e.target.value)}
          />
          <Button
            variant="contained"
            onClick={handleSaveAdminCredentials}
            disabled={credentialsSaving}
            sx={{
              alignSelf: "flex-start",
              bgcolor: "#173c2f",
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

      {/* Do'kon nomi */}
      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 2 }}>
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
          />
          <Button
            variant="contained"
            onClick={handleSaveShopName}
            sx={{
              bgcolor: "#1e5b3d",
              px: 3,
              borderRadius: 2.5,
              fontWeight: 700,
              "&:hover": { bgcolor: "#17462f" },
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
      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 1 }}>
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
            sx={{ borderColor: "#1e5b3d", color: "#1e5b3d", borderRadius: 2.5 }}
          >
            JSON zaxira olish
          </Button>

          <Button
            component="label"
            variant="outlined"
            startIcon={<RestoreIcon />}
            sx={{ borderColor: "#1e5b3d", color: "#1e5b3d", borderRadius: 2.5 }}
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
            sx={{ borderColor: "#1e5b3d", color: "#1e5b3d", borderRadius: 2.5 }}
          >
            Excel yuklab olish
          </Button>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 1 }}>
          Faoliyat jurnali
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Admin va mijoz amallari qurilmada saqlanadi; oxirgi 500 ta yozuv ko‘rsatiladi.
        </Typography>
        {auditError && <Alert severity="error">{auditError}</Alert>}
        {!auditError && auditEntries.length === 0 && (
          <Typography color="text.secondary">Hozircha jurnal yozuvlari yo‘q.</Typography>
        )}
        <Stack spacing={1}>
          {auditEntries.map((entry) => (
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
      <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
        <Typography variant="h6" fontWeight={800} color="#c62828" sx={{ mb: 1 }}>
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