import { useState } from "react";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Stack,
  Alert,
  Chip,
  Divider,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import PhoneField from "../components/PhoneField";
import {
  encodeSecret,
  extractUzLocalDigits,
  formatUzPhoneInput,
  isValidUzPhone,
  isHashedSecret,
  LEGACY_DEFAULT_ADMIN_SECRET,
  normalizeText,
  verifySecret,
} from "../utils/textHelpers";
import { getTodayISODate } from "../utils/formatters";

export default function EntryGate({
  shopName = "Qora Daftar",
  customerAccounts = [],
  onRegisterCustomer,
  onLoginCustomer,
  onLoginAdmin,
  onUpdateAdminCredentials,
  onMigrateAdminPassword,
  onMigrateCustomerPassword,
  adminCredentials = { login: "admin", passwordHash: "" },
}) {
  const [roleTab, setRoleTab] = useState("customer");
  const [customerMode, setCustomerMode] = useState("login");

  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [customerError, setCustomerError] = useState("");

  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regAddress, setRegAddress] = useState("");

  const [adminLogin, setAdminLogin] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [adminError, setAdminError] = useState("");
  const [changeDefaultPasswordOpen, setChangeDefaultPasswordOpen] =
    useState(false);
  const [pendingAdminProfile, setPendingAdminProfile] = useState(null);
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");
  const [passwordChangeError, setPasswordChangeError] = useState("");
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);

  const handleCustomerLogin = async () => {
    const targetLocal = extractUzLocalDigits(loginPhone);
    const cleanPass = String(loginPassword || "").trim();

    if (!isValidUzPhone(loginPhone)) {
      setCustomerError("Telefon raqamini to‘liq kiriting (9 ta raqam)");
      return;
    }

    const found = (customerAccounts || []).find(
      (acc) => extractUzLocalDigits(acc?.phone) === targetLocal
    );

    if (!found) {
      setCustomerError(
        "Bu telefon raqami bilan akkaunt topilmadi. «Yangi akkaunt ochish» bo‘limidan ro‘yxatdan o‘ting."
      );
      return;
    }

    const storedSecret = found.passwordHash || found.password || "";
    try {
      if (!cleanPass || !(await verifySecret(cleanPass, storedSecret))) {
        setCustomerError("Parol noto‘g‘ri kiritildi");
        return;
      }

      if (!isHashedSecret(storedSecret)) {
        const passwordHash = await encodeSecret(cleanPass);
        onMigrateCustomerPassword?.(found.id, passwordHash);
      }
    } catch (error) {
      console.error("Mijoz parolini tekshirishda xatolik:", error);
      setCustomerError("Parolni xavfsiz tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }

    const formattedPhone = formatUzPhoneInput(found.phone) || found.phone;
    setCustomerError("");
    onLoginCustomer?.({
      ...found,
      id: found.id || Date.now(),
      role: "customer",
      phone: formattedPhone,
    });
  };

  const handleCustomerRegister = async () => {
    const cleanName = String(regName || "").trim();
    const formattedPhone = formatUzPhoneInput(regPhone);
    const cleanPass = String(regPassword || "").trim();

    if (!cleanName) {
      setCustomerError("Ism va familiyangizni kiriting");
      return;
    }
    if (!isValidUzPhone(formattedPhone)) {
      setCustomerError("Telefon raqamini to‘liq kiriting (9 ta raqam)");
      return;
    }
    if (!cleanPass || cleanPass.length < 8) {
      setCustomerError("Kamida 8 ta belgidan iborat parol o‘rnating");
      return;
    }

    const newLocal = extractUzLocalDigits(formattedPhone);
    const exists = (customerAccounts || []).some(
      (acc) => extractUzLocalDigits(acc?.phone) === newLocal
    );
    if (exists) {
      setCustomerError(
        "Bu telefon raqami allaqachon ro‘yxatdan o‘tgan. «Kirish» bo‘limidan kiring."
      );
      return;
    }

    let passwordHash;
    try {
      passwordHash = await encodeSecret(cleanPass);
    } catch (error) {
      console.error("Mijoz parolini xeshlashda xatolik:", error);
      setCustomerError("Parolni xavfsiz saqlab bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }

    const newAccount = {
      id: Date.now(),
      role: "customer",
      name: cleanName,
      phone: formattedPhone,
      passwordHash,
      address: String(regAddress || "").trim(),
      createdAt: getTodayISODate(),
    };

    setCustomerError("");
    onRegisterCustomer?.(newAccount);
  };

  const handleAdminSubmit = async () => {
    const cleanLogin = normalizeText(adminLogin);
    const cleanPass = String(adminPassword || "").trim();

    if (!cleanLogin || !cleanPass) {
      setAdminError("Admin login va parolini kiriting");
      return;
    }

    const expectedLogin = normalizeText(adminCredentials?.login || "admin");
    const expectedSecret =
      adminCredentials?.passwordHash ||
      adminCredentials?.password ||
      LEGACY_DEFAULT_ADMIN_SECRET;

    const loginOk = cleanLogin === expectedLogin;
    let passOk = false;
    try {
      passOk = await verifySecret(cleanPass, expectedSecret);
    } catch (error) {
      console.error("Admin parolini tekshirishda xatolik:", error);
      setAdminError("Parolni tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }

    if (!loginOk || !passOk) {
      setAdminError("Admin login yoki parol noto‘g‘ri");
      return;
    }

    setAdminError("");
    const adminProfile = {
      id: "admin",
      role: "admin",
      name: adminCredentials?.name || "Do‘kon Admini",
      login: String(adminLogin || "").trim(),
    };

    if (cleanPass === "admin123") {
      setPendingAdminProfile(adminProfile);
      setChangeDefaultPasswordOpen(true);
      return;
    }

    try {
      if (!isHashedSecret(expectedSecret)) {
        const passwordHash = await encodeSecret(cleanPass);
        onMigrateAdminPassword?.(passwordHash);
      }
    } catch (error) {
      console.error("Admin parolini xavfsiz formatga o‘tkazishda xatolik:", error);
      setAdminError("Parolni xavfsiz yangilab bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }
    onLoginAdmin?.(adminProfile);
  };

  const handleChangeDefaultPassword = async () => {
    const cleanNewPassword = newAdminPassword.trim();
    if (cleanNewPassword.length < 8) {
      setPasswordChangeError("Yangi parol kamida 8 ta belgidan iborat bo‘lsin");
      return;
    }
    if (cleanNewPassword === "admin123") {
      setPasswordChangeError("Standart paroldan boshqa parol tanlang");
      return;
    }
    if (cleanNewPassword !== confirmAdminPassword.trim()) {
      setPasswordChangeError("Yangi parollar mos kelmadi");
      return;
    }

    setPasswordChangeLoading(true);
    try {
      const passwordHash = await encodeSecret(cleanNewPassword);
      if (typeof onUpdateAdminCredentials !== "function") {
        throw new Error("Admin parolini saqlash xizmati mavjud emas");
      }
      const saved = await onUpdateAdminCredentials({
        ...adminCredentials,
        passwordHash,
      });
      if (saved === false) {
        throw new Error("Admin parolini saqlash rad etildi");
      }
      setChangeDefaultPasswordOpen(false);
      setPasswordChangeError("");
      onLoginAdmin?.(pendingAdminProfile);
    } catch (error) {
      console.error("Admin parolini yangilashda xatolik:", error);
      setPasswordChangeError("Parolni saqlab bo‘lmadi. Qayta urinib ko‘ring.");
    } finally {
      setPasswordChangeLoading(false);
    }
  };

  const handleRoleChange = (nextRole) => {
    setRoleTab(nextRole);
    setCustomerError("");
    setAdminError("");
  };

  const handleCustomerModeChange = (nextMode) => {
    setCustomerMode(nextMode);
    setCustomerError("");
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        background:
          "linear-gradient(135deg, #0f2920 0%, #173c2f 55%, #2f7255 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        p: { xs: 2, md: 4 },
      }}
    >
      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 520,
          p: { xs: 3, md: 4 },
          borderRadius: 4,
          bgcolor: "white",
        }}
      >
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <Chip
            label="XAVFSIZ KIRISH TIZIMI"
            sx={{
              fontWeight: 800,
              bgcolor: "#e8f5e9",
              color: "#173c2f",
              mb: 1.5,
            }}
          />
          <Typography variant="h4" fontWeight={800} color="#173c2f">
            {shopName}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Mijoz kabinetiga kiring yoki Admin sifatida tizimni boshqaring
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5} sx={{ mb: 3 }}>
          <Button
            fullWidth
            variant={roleTab === "customer" ? "contained" : "outlined"}
            onClick={() => handleRoleChange("customer")}
            sx={{
              py: 1.3,
              borderRadius: 3,
              fontWeight: 800,
              bgcolor: roleTab === "customer" ? "#b45309" : "transparent",
              borderColor: "#b45309",
              color: roleTab === "customer" ? "white" : "#b45309",
              "&:hover": {
                bgcolor: roleTab === "customer" ? "#92400e" : "#fff8f1",
              },
            }}
          >
            Mijoz bo‘limi
          </Button>

          <Button
            fullWidth
            variant={roleTab === "admin" ? "contained" : "outlined"}
            onClick={() => handleRoleChange("admin")}
            sx={{
              py: 1.3,
              borderRadius: 3,
              fontWeight: 800,
              bgcolor: roleTab === "admin" ? "#173c2f" : "transparent",
              borderColor: "#173c2f",
              color: roleTab === "admin" ? "white" : "#173c2f",
              "&:hover": {
                bgcolor: roleTab === "admin" ? "#0f2920" : "#f0f7f3",
              },
            }}
          >
            Admin kirishi
          </Button>
        </Stack>

        <Divider sx={{ mb: 3 }} />

        {roleTab === "customer" ? (
          <Box>
            <Stack direction="row" spacing={1} sx={{ mb: 2.5 }}>
              <Button
                fullWidth
                size="small"
                variant={customerMode === "login" ? "contained" : "outlined"}
                onClick={() => handleCustomerModeChange("login")}
                sx={{
                  borderRadius: 2.5,
                  bgcolor:
                    customerMode === "login" ? "#1e5b3d" : "transparent",
                  borderColor: "#1e5b3d",
                  color: customerMode === "login" ? "white" : "#1e5b3d",
                }}
              >
                Akkauntga kirish
              </Button>

              <Button
                fullWidth
                size="small"
                variant={customerMode === "register" ? "contained" : "outlined"}
                onClick={() => handleCustomerModeChange("register")}
                sx={{
                  borderRadius: 2.5,
                  bgcolor:
                    customerMode === "register" ? "#1e5b3d" : "transparent",
                  borderColor: "#1e5b3d",
                  color: customerMode === "register" ? "white" : "#1e5b3d",
                }}
              >
                Yangi akkaunt ochish
              </Button>
            </Stack>

            {customerMode === "login" ? (
              <Box>
                <PhoneField
                  label="Telefon raqamingiz"
                  value={loginPhone}
                  onChange={(val) => {
                    setLoginPhone(val);
                    setCustomerError("");
                  }}
                  sx={{ mb: 2 }}
                  autoFocus
                />

                <TextField
                  fullWidth
                  type="password"
                  label="Parolingiz"
                  placeholder="Akkaunt ochgandagi parol"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setCustomerError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCustomerLogin();
                  }}
                  sx={{ mb: 2 }}
                />

                {customerError && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {customerError}
                  </Alert>
                )}

                <Button
                  fullWidth
                  variant="contained"
                  onClick={handleCustomerLogin}
                  sx={{
                    py: 1.4,
                    borderRadius: 3,
                    fontWeight: 800,
                    bgcolor: "#b45309",
                    "&:hover": { bgcolor: "#92400e" },
                  }}
                >
                  Mijoz kabinetiga kirish
                </Button>
              </Box>
            ) : (
              <Box>
                <TextField
                  fullWidth
                  label="Ism va familiyangiz"
                  placeholder="Masalan: Ali Valiyev"
                  value={regName}
                  onChange={(e) => {
                    setRegName(e.target.value);
                    setCustomerError("");
                  }}
                  sx={{ mb: 2 }}
                  autoFocus
                />

                <PhoneField
                  label="Telefon raqamingiz"
                  value={regPhone}
                  onChange={(val) => {
                    setRegPhone(val);
                    setCustomerError("");
                  }}
                  sx={{ mb: 2 }}
                />

                <TextField
                  fullWidth
                  type="password"
                  label="Parol o‘rnating (kamida 8 ta belgi)"
                  placeholder="Kamida 8 ta belgi"
                  value={regPassword}
                  onChange={(e) => {
                    setRegPassword(e.target.value);
                    setCustomerError("");
                  }}
                  sx={{ mb: 2 }}
                />

                <TextField
                  fullWidth
                  label="Manzil yoki izoh (ixtiyoriy)"
                  placeholder="Manzilingizni kiriting"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  sx={{ mb: 2 }}
                />

                {customerError && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {customerError}
                  </Alert>
                )}

                <Button
                  fullWidth
                  variant="contained"
                  onClick={handleCustomerRegister}
                  sx={{
                    py: 1.4,
                    borderRadius: 3,
                    fontWeight: 800,
                    bgcolor: "#1e5b3d",
                    "&:hover": { bgcolor: "#17462f" },
                  }}
                >
                  Akkaunt yaratish va kirish
                </Button>
              </Box>
            )}
          </Box>
        ) : (
          <Box>
            <TextField
              fullWidth
              label="Admin login"
              placeholder="Loginni kiriting"
              value={adminLogin}
              onChange={(e) => {
                setAdminLogin(e.target.value);
                setAdminError("");
              }}
              sx={{ mb: 2 }}
              autoFocus
            />

            <TextField
              fullWidth
              type="password"
              label="Admin parol"
              placeholder="Parolni kiriting"
              value={adminPassword}
              onChange={(e) => {
                setAdminPassword(e.target.value);
                setAdminError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAdminSubmit();
              }}
              sx={{ mb: 2 }}
            />

            {adminError && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {adminError}
              </Alert>
            )}

            <Button
              fullWidth
              variant="contained"
              onClick={handleAdminSubmit}
              sx={{
                py: 1.4,
                borderRadius: 3,
                fontWeight: 800,
                bgcolor: "#173c2f",
                "&:hover": { bgcolor: "#0f2920" },
              }}
            >
              Admin paneliga kirish
            </Button>
          </Box>
        )}
      </Paper>
      <Dialog
        open={changeDefaultPasswordOpen}
        onClose={() => {}}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Standart parolni o‘zgartiring</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Xavfsizlik uchun admin123 paroli bilan tizimga kirishni davom
            ettirishdan oldin yangi parol o‘rnating.
          </Alert>
          <TextField
            fullWidth
            type="password"
            label="Yangi admin paroli"
            value={newAdminPassword}
            onChange={(event) => {
              setNewAdminPassword(event.target.value);
              setPasswordChangeError("");
            }}
            sx={{ mb: 2 }}
          />
          <TextField
            fullWidth
            type="password"
            label="Yangi parolni takrorlang"
            value={confirmAdminPassword}
            onChange={(event) => {
              setConfirmAdminPassword(event.target.value);
              setPasswordChangeError("");
            }}
          />
          {passwordChangeError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {passwordChangeError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button
            fullWidth
            variant="contained"
            onClick={handleChangeDefaultPassword}
            disabled={passwordChangeLoading}
            sx={{ bgcolor: "#173c2f" }}
          >
            {passwordChangeLoading ? "Saqlanmoqda..." : "Parolni saqlash"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}