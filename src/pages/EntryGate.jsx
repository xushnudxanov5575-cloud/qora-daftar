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
} from "@mui/material";
import PhoneField from "../components/PhoneField";
import {
  encodeSecret,
  extractUzLocalDigits,
  formatUzPhoneInput,
  isValidUzPhone,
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

  const handleCustomerLogin = () => {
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
    if (!cleanPass || !verifySecret(cleanPass, storedSecret)) {
      setCustomerError("Parol noto‘g‘ri kiritildi");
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

  const handleCustomerRegister = () => {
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
    if (!cleanPass || cleanPass.length < 4) {
      setCustomerError("Kamida 4 ta belgidan iborat parol o‘rnating");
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

    const newAccount = {
      id: Date.now(),
      role: "customer",
      name: cleanName,
      phone: formattedPhone,
      passwordHash: encodeSecret(cleanPass),
      address: String(regAddress || "").trim(),
      createdAt: getTodayISODate(),
    };

    setCustomerError("");
    onRegisterCustomer?.(newAccount);
  };

  const handleAdminSubmit = () => {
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
      encodeSecret("admin123");

    const loginOk = cleanLogin === expectedLogin;
    const passOk = verifySecret(cleanPass, expectedSecret);

    if (!loginOk || !passOk) {
      setAdminError("Admin login yoki parol noto‘g‘ri");
      return;
    }

    setAdminError("");
    onLoginAdmin?.({
      id: "admin",
      role: "admin",
      name: adminCredentials?.name || "Do‘kon Admini",
      login: String(adminLogin || "").trim(),
    });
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
                  label="Parol o‘rnating (kamida 4 ta belgi)"
                  placeholder="Masalan: 1122"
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
    </Box>
  );
}