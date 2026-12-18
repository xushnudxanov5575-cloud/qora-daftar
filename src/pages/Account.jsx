import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Stack,
  Alert,
  Chip,
} from "@mui/material";
import PhoneField from "../components/PhoneField";
import { formatMoney, getTodayISODate } from "../utils/formatters";
import { api } from "../utils/storage";
import { STORAGE_KEYS } from "../utils/storage";
import { logError } from "../utils/logger.js";

export default function Account({
  userProfile,
  setUserProfile,
  customers = [],
}) {
  const navigate = useNavigate();

  const [name, setName] = useState(userProfile?.name || "");
  const [phone, setPhone] = useState(userProfile?.phone || "");
  const [note, setNote] = useState(userProfile?.note || "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Agar telefon raqami qarzdorlar ro'yxatida bo'lsa, o'z qarzini topish
  const matchedCustomer = customers.find(
    (c) =>
      c.phone.replace(/\s/g, "") === phone.replace(/\s/g, "") &&
      phone.trim() !== ""
  );

  const handleSaveProfile = async () => {
    const cleanName = name.trim();
    const cleanPhone = phone.trim();

    if (!cleanName) {
      setError("Ismingizni kiriting");
      return;
    }

    const updatedProfile = {
      name: cleanName,
      phone: cleanPhone,
      note: note.trim(),
      updatedAt: getTodayISODate(),
    };

    try {
      await api.migrateLegacyStorage();
      await api.set(STORAGE_KEYS.userProfile, updatedProfile);
      setUserProfile(updatedProfile);
    } catch (storageError) {
      logError(storageError, { area: "account-profile-save" });
      setError("Profilni saqlab bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }
    setError("");
    setMessage("Profil ma’lumotlari saqlandi!");
  };

  const handleClearProfile = async () => {
    try {
      await api.delete(STORAGE_KEYS.userProfile);
      setUserProfile(null);
    } catch (storageError) {
      logError(storageError, { area: "account-profile-delete" });
      setError("Profilni tozalab bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }
    setName("");
    setPhone("");
    setNote("");
    setMessage("Profil tozalandi. Saytdan profilsiz foydalanishda davom etishingiz mumkin.");
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 680 }}>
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
            Mijoz profili
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Profil ochish ixtiyoriy — saytdan profilsiz ham to‘liq foydalanish mumkin
          </Typography>
        </Box>

        <Button
          variant="outlined"
          onClick={() => navigate("/")}
          sx={{
            borderColor: "#1e5b3d",
            color: "#1e5b3d",
            borderRadius: 3,
            fontWeight: 700,
          }}
        >
          Bosh sahifaga qaytish
        </Button>
      </Box>

      <Paper elevation={0} sx={{ p: 3, mb: 3, borderRadius: 4 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Typography variant="h6" fontWeight={800} color="#173c2f">
            Shaxsiy ma’lumotlar
          </Typography>
          <Chip
            label={userProfile ? "Profil faol" : "Profil ochilmagan (ixtiyoriy)"}
            sx={{
              fontWeight: 700,
              bgcolor: userProfile ? "#e8f5e9" : "#f0f2f1",
              color: userProfile ? "#1e5b3d" : "#546e63",
            }}
          />
        </Box>

        <TextField
          fullWidth
          label="Ism va familiya"
          placeholder="Masalan: Azizbek Karimov"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
            setMessage("");
          }}
          sx={{ mb: 2 }}
          autoComplete="name"
        />

        <PhoneField
          label="Telefon raqami (ixtiyoriy)"
          value={phone}
          onChange={(value) => {
            setPhone(value);
            setMessage("");
          }}
          sx={{ mb: 2 }}
        />

        <TextField
          fullWidth
          label="Qo‘shimcha izoh (ixtiyoriy)"
          placeholder="Masalan: Doimiy xaridor"
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setMessage("");
          }}
          sx={{ mb: 2 }}
          autoComplete="off"
        />

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {message && (
          <Alert severity="success" sx={{ mb: 2 }}>
            {message}
          </Alert>
        )}

        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
          <Button
            variant="contained"
            onClick={handleSaveProfile}
            sx={{
              bgcolor: "#1e5b3d",
              borderRadius: 2.5,
              fontWeight: 700,
              px: 3,
              "&:hover": { bgcolor: "#17462f" },
            }}
          >
            Profilni saqlash
          </Button>

          {userProfile && (
            <Button
              variant="outlined"
              color="error"
              onClick={handleClearProfile}
              sx={{ borderRadius: 2.5, fontWeight: 700 }}
            >
              Profilni tozalash
            </Button>
          )}
        </Stack>
      </Paper>

      {matchedCustomer && (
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
            Sizning ro‘yxatdagi qarz holatingiz ({matchedCustomer.name})
          </Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 1 }}>
            {formatMoney(matchedCustomer.debt)}
          </Typography>
          <Button
            variant="contained"
            onClick={() => navigate(`/customers/${matchedCustomer.id}`)}
            sx={{
              mt: 2,
              bgcolor: "#ffffff",
              color: "#173c2f",
              fontWeight: 700,
              borderRadius: 2.5,
              "&:hover": { bgcolor: "#e8f5e9" },
            }}
          >
            Tarixni ko‘rish
          </Button>
        </Paper>
      )}
    </Box>
  );
}