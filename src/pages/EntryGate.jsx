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
import PasswordField from "../components/PasswordField";
import {
  encodeSecret,
  extractUzLocalDigits,
  formatUzPhoneInput,
  isHashedSecret,
  LEGACY_DEFAULT_ADMIN_SECRET,
  normalizeText,
  verifySecret,
} from "../utils/textHelpers";
import { getTodayISODate } from "../utils/formatters";
import {
  adminLoginSchema,
  customerLoginSchema,
  customerRegistrationSchema,
  passwordChangeSchema,
} from "../utils/validation";
import { logError } from "../utils/logger.js";
import {
  clearFailedLogins,
  getLoginLockStatus,
  recordFailedLogin,
} from "../utils/loginSecurity";
import { getTotpFactor, verifyTotpCode } from "../utils/mfa";

export default function EntryGate({
  shopName = "Qora Daftar",
  customerAccounts = [],
  onRegisterCustomer,
  onLoginCustomer,
  onLoginAdmin,
  onUpdateAdminCredentials,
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
  const [sellerLogin, setSellerLogin] = useState("");
  const [sellerPassword, setSellerPassword] = useState("");
  const [sellerError, setSellerError] = useState("");
  const [changeDefaultPasswordOpen, setChangeDefaultPasswordOpen] =
    useState(false);
  const [pendingAdminProfile, setPendingAdminProfile] = useState(null);
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [confirmAdminPassword, setConfirmAdminPassword] = useState("");
  const [passwordChangeError, setPasswordChangeError] = useState("");
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);
  const [mfaOpen, setMfaOpen] = useState(false);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaError, setMfaError] = useState("");
  const [mfaLoading, setMfaLoading] = useState(false);

  const handleCustomerLogin = async () => {
    const validation = customerLoginSchema.safeParse({
      phone: loginPhone,
      password: loginPassword,
    });
    if (!validation.success) {
      setCustomerError(validation.error.issues[0]?.message);
      return;
    }
    const targetLocal = extractUzLocalDigits(validation.data.phone);
    const cleanPass = validation.data.password;
    const lockStatus = getLoginLockStatus(`customer:${targetLocal}`);
    if (lockStatus.locked) {
      setCustomerError(
        `Juda ko‘p noto‘g‘ri urinish. ${lockStatus.retryAfterSeconds} soniyadan keyin qayta urinib ko‘ring.`
      );
      return;
    }

    const found = (customerAccounts || []).find(
      (acc) => extractUzLocalDigits(acc?.phone) === targetLocal
    );

    if (!found) {
      const failed = recordFailedLogin(`customer:${targetLocal}`);
      setCustomerError(
        failed.locked
          ? `Juda ko‘p noto‘g‘ri urinish. ${failed.retryAfterSeconds} soniyadan keyin qayta urinib ko‘ring.`
          : "Bu telefon raqami bilan akkaunt topilmadi. «Yangi akkaunt ochish» bo‘limidan ro‘yxatdan o‘ting."
      );
      return;
    }

    const storedSecret = found.passwordHash || found.password || "";
    try {
      if (!cleanPass || !(await verifySecret(cleanPass, storedSecret))) {
        const failed = recordFailedLogin(`customer:${targetLocal}`);
        setCustomerError(
          failed.locked
            ? `Juda ko‘p noto‘g‘ri urinish. ${failed.retryAfterSeconds} soniyadan keyin qayta urinib ko‘ring.`
            : "Parol noto‘g‘ri kiritildi"
        );
        return;
      }

      if (!isHashedSecret(storedSecret)) {
        const passwordHash = await encodeSecret(cleanPass);
        onMigrateCustomerPassword?.(found.id, passwordHash);
      }
    } catch (error) {
      logError(error, { area: "customer-login" });
      setCustomerError("Parolni xavfsiz tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }

    const formattedPhone = formatUzPhoneInput(found.phone) || found.phone;
    clearFailedLogins(`customer:${targetLocal}`);
    setCustomerError("");
    onLoginCustomer?.({
      ...found,
      id: found.id || Date.now(),
      role: "customer",
      phone: formattedPhone,
    });
  };

  const handleCustomerRegister = async () => {
    const validation = customerRegistrationSchema.safeParse({
      name: regName,
      phone: regPhone,
      password: regPassword,
    });
    if (!validation.success) {
      setCustomerError(validation.error.issues[0]?.message);
      return;
    }
    const { name: cleanName, phone: formattedPhone, password: cleanPass } =
      validation.data;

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
      logError(error, { area: "customer-password-hash" });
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

  const handleSellerSubmit = async () => {
    const login = sellerLogin.trim();
    const password = sellerPassword;
    if (!login || !password) {
      setSellerError("Seller login va parolini kiriting.");
      return;
    }
    const seller = (adminCredentials?.sellers || []).find(
      (item) => String(item.login).toLowerCase() === login.toLowerCase()
    );
    if (!seller) {
      setSellerError("Seller akkaunti topilmadi.");
      return;
    }
    try {
      const passOk = await verifySecret(password, seller.passwordHash || "");
      if (!passOk) {
        setSellerError("Seller login yoki parol noto‘g‘ri.");
        return;
      }
      setSellerError("");
      onLoginAdmin?.({
        id: seller.id,
        role: "seller",
        name: seller.name,
        login: seller.login,
      });
    } catch (error) {
      logError(error, { area: "seller-login" });
      setSellerError("Seller parolini tekshirib bo‘lmadi.");
    }
  };

  const handleAdminSubmit = async () => {
    const validation = adminLoginSchema.safeParse({
      login: adminLogin,
      password: adminPassword,
    });
    if (!validation.success) {
      setAdminError(validation.error.issues[0]?.message);
      return;
    }
    const cleanLogin = normalizeText(validation.data.login);
    const cleanPass = validation.data.password;
    const adminIdentity = `admin:${cleanLogin}`;
    const lockStatus = getLoginLockStatus(adminIdentity);
    if (lockStatus.locked) {
      setAdminError(
        `Juda ko‘p noto‘g‘ri urinish. ${lockStatus.retryAfterSeconds} soniyadan keyin qayta urinib ko‘ring.`
      );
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
      logError(error, { area: "admin-login" });
      setAdminError("Parolni tekshirib bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }

    if (!loginOk || !passOk) {
      const failed = recordFailedLogin(adminIdentity);
      setAdminError(
        failed.locked
          ? `Juda ko‘p noto‘g‘ri urinish. ${failed.retryAfterSeconds} soniyadan keyin qayta urinib ko‘ring.`
          : "Admin login yoki parol noto‘g‘ri"
      );
      return;
    }

    clearFailedLogins(adminIdentity);
    setAdminError("");
    const adminProfile = {
      id: "admin",
      role: "admin",
      name: adminCredentials?.name || "Do‘kon Admini",
      login: String(adminLogin || "").trim(),
    };

    if (!isHashedSecret(expectedSecret)) {
      setPendingAdminProfile(adminProfile);
      setChangeDefaultPasswordOpen(true);
      return;
    }

    if (adminCredentials?.mfaEnabled) {
      try {
        const factor = await getTotpFactor();
        if (!factor) {
          setAdminError(
            "Supabase hisobingizga tasdiqlangan TOTP faktori ulanmagan."
          );
          return;
        }
        setPendingAdminProfile(adminProfile);
        setMfaFactorId(factor.id);
        setMfaCode("");
        setMfaError("");
        setMfaOpen(true);
        return;
      } catch (error) {
        logError(error, { area: "admin-mfa-list" });
        setAdminError(
          error?.message || "Supabase MFA tekshiruvida xatolik yuz berdi."
        );
        return;
      }
    }

    onLoginAdmin?.(adminProfile);
  };

  const handleChangeDefaultPassword = async () => {
    const validation = passwordChangeSchema.safeParse({
      password: newAdminPassword,
      confirmPassword: confirmAdminPassword,
    });
    if (!validation.success) {
      setPasswordChangeError(validation.error.issues[0]?.message);
      return;
    }
    const cleanNewPassword = validation.data.password;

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
      if (adminCredentials?.mfaEnabled) {
        try {
          const factor = await getTotpFactor();
          if (!factor) throw new Error("Supabase TOTP faktori topilmadi");
          setMfaFactorId(factor.id);
          setMfaCode("");
          setMfaError("");
          setMfaOpen(true);
        } catch (error) {
          logError(error, { area: "admin-mfa-list" });
          setPasswordChangeError(
            error?.message || "Supabase MFA sozlamasini tekshirib bo‘lmadi."
          );
        }
      } else {
        onLoginAdmin?.(pendingAdminProfile);
      }
    } catch (error) {
      logError(error, { area: "admin-password-change" });
      setPasswordChangeError("Parolni saqlab bo‘lmadi. Qayta urinib ko‘ring.");
    } finally {
      setPasswordChangeLoading(false);
    }
  };

  const handleVerifyMfa = async () => {
    if (!/^\d{6}$/.test(mfaCode)) {
      setMfaError("6 raqamli autentifikator kodini kiriting.");
      return;
    }
    setMfaLoading(true);
    try {
      await verifyTotpCode(mfaFactorId, mfaCode);
      setMfaOpen(false);
      setMfaError("");
      onLoginAdmin?.(pendingAdminProfile);
    } catch (error) {
      logError(error, { area: "admin-mfa-verify" });
      setMfaError(error?.message || "MFA kodi noto‘g‘ri yoki muddati tugagan.");
    } finally {
      setMfaLoading(false);
    }
  };

  const handleRoleChange = (nextRole) => {
    setRoleTab(nextRole);
    setCustomerError("");
    setAdminError("");
    setSellerError("");
  };

  const handleCustomerModeChange = (nextMode) => {
    setCustomerMode(nextMode);
    setCustomerError("");
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        bgcolor: "background.default",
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
          bgcolor: "paper",
        }}
      >
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <Chip
            label="XAVFSIZ KIRISH TIZIMI"
            sx={{
              fontWeight: 800,
              bgcolor: "success.light",
              color: "success.dark",
              mb: 1.5,
            }}
          />
          <Typography variant="h4" color="text.primary">
            {shopName}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Mijoz kabinetiga kiring yoki Admin sifatida tizimni boshqaring
          </Typography>
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mb: 3 }}>
          <Button
            fullWidth
            variant={roleTab === "customer" ? "contained" : "outlined"}
            onClick={() => handleRoleChange("customer")}
            sx={{
              py: 1.3,
              borderRadius: 3,
              fontWeight: 800,
              bgcolor: roleTab === "customer" ? "success.main" : "white",
              borderColor: "success.main",
              color: roleTab === "customer" ? "success.contrastText" : "text.primary",
              "&:hover": {
                bgcolor: roleTab === "customer" ? "success.main" : "white",
                borderColor: "success.main",
                color: roleTab === "customer" ? "success.contrastText" : "text.primary",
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
              bgcolor: roleTab === "admin" ? "success.main" : "black",
              borderColor: "success.main",
              color: roleTab === "admin" ? "success.contrastText" : "text.primary",
              "&:hover": {
                bgcolor: roleTab === "admin" ? "success.main" : "white",
                borderColor: "success.main",
                color: roleTab === "admin" ? "success.contrastText" : "text.primary",
              },
            }}
          >
            Admin kirishi
          </Button>
          <Button
            fullWidth
            variant={roleTab === "seller" ? "contained" : "outlined"}
            onClick={() => handleRoleChange("seller")}
            sx={{
              py: 1.3,
              borderRadius: 3,
              fontWeight: 800,
              bgcolor: roleTab === "seller" ? "success.main" : "white",
              borderColor: "success.main",
              color: roleTab === "seller" ? "success.contrastText" : "text.primary",
              "&:hover": {
                bgcolor: roleTab === "seller" ? "success.main" : "white",
                borderColor: "success.main",
                color: roleTab === "seller" ? "success.contrastText" : "text.primary",
              },
            }}
          >
            Seller kirishi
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
                    customerMode === "login" ? "success.main" : "white",
                  borderColor: "success.main",
                  color: customerMode === "login" ? "success.contrastText" : "text.primary",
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
                    customerMode === "register" ? "success.main" : "white",
                  borderColor: "success.main",
                  color: customerMode === "register" ? "success.contrastText" : "text.primary",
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

                <PasswordField
                  fullWidth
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
                  autoComplete="current-password"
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
                    bgcolor: "success.main",
                    "&:hover": { bgcolor: "success.dark" },
                  }}
                >
                  Mijoz kabinetiga kirish
                </Button>
              </Box>
            ) : roleTab === "seller" ? (
              <Box>
                <TextField
                  fullWidth
                  label="Seller login"
                  value={sellerLogin}
                  onChange={(event) => {
                    setSellerLogin(event.target.value);
                    setSellerError("");
                  }}
                  sx={{ mb: 2 }}
                  autoComplete="username"
                />
                <PasswordField
                  fullWidth
                  label="Seller paroli"
                  value={sellerPassword}
                  onChange={(event) => {
                    setSellerPassword(event.target.value);
                    setSellerError("");
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") handleSellerSubmit();
                  }}
                  sx={{ mb: 2 }}
                  autoComplete="current-password"
                />
                {sellerError && (
                  <Alert severity="error" sx={{ mb: 2 }}>
                    {sellerError}
                  </Alert>
                )}
                <Button
                  fullWidth
                  variant="contained"
                  onClick={handleSellerSubmit}
                  sx={{ py: 1.4, borderRadius: 3, fontWeight: 800 }}
                >
                  Seller kabinetiga kirish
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
                  autoComplete="name"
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

                <PasswordField
                  fullWidth
                  label="Parol o‘rnating (kamida 8 ta belgi)"
                  placeholder="Kamida 8 ta belgi"
                  value={regPassword}
                  onChange={(e) => {
                    setRegPassword(e.target.value);
                    setCustomerError("");
                  }}
                  sx={{ mb: 2 }}
                  autoComplete="new-password"
                />

                <TextField
                  fullWidth
                  label="Manzil yoki izoh (ixtiyoriy)"
                  placeholder="Manzilingizni kiriting"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  sx={{ mb: 2 }}
                  autoComplete="street-address"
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
                    bgcolor: "secondary.main",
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
              autoComplete="username"
            />

            <PasswordField
              fullWidth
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
              autoComplete="current-password"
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
                bgcolor: "primary.main",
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
          <PasswordField
            fullWidth
            label="Yangi admin paroli"
            value={newAdminPassword}
            onChange={(event) => {
              setNewAdminPassword(event.target.value);
              setPasswordChangeError("");
            }}
            sx={{ mb: 2 }}
            autoComplete="new-password"
          />
          <PasswordField
            fullWidth
            label="Yangi parolni takrorlang"
            value={confirmAdminPassword}
            onChange={(event) => {
              setConfirmAdminPassword(event.target.value);
              setPasswordChangeError("");
            }}
            autoComplete="new-password"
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
            sx={{ bgcolor: "primary.main" }}
          >
            {passwordChangeLoading ? "Saqlanmoqda..." : "Parolni saqlash"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={mfaOpen}
        onClose={() => setMfaOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle fontWeight={800}>Ikki bosqichli tasdiq</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            Autentifikator ilovasidagi 6 raqamli joriy kodni kiriting.
          </Alert>
          <TextField
            fullWidth
            label="MFA kodi"
            value={mfaCode}
            onChange={(event) =>
              setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            slotProps={{ htmlInput: { "aria-label": "Supabase TOTP MFA kodi" } }}
          />
          {mfaError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {mfaError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button onClick={() => setMfaOpen(false)}>Bekor qilish</Button>
          <Button
            variant="contained"
            onClick={handleVerifyMfa}
            disabled={mfaLoading}
          >
            {mfaLoading ? "Tekshirilmoqda..." : "Tasdiqlash"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}