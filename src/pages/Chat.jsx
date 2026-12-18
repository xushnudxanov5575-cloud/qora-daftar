import { useEffect, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Stack,
  Chip,
  Divider,
  Alert,
} from "@mui/material";
import { formatMoney, getTodayISODate } from "../utils/formatters";
import { api, STORAGE_KEYS } from "../utils/storage";
import { logError } from "../utils/logger.js";

const initialMessages = [
  {
    id: 1,
    sender: "bot",
    text:
      "Assalomu alaykum, Admin! Barcha qarzdorlik amallarini shu chatning o‘zidan boshqarishingiz mumkin.\n\n" +
      "Namunalar:\n" +
      "• Qarzdor qo'shish: Vali Aliyev, 90 111 22 33\n" +
      "• Qarz: Ali Valiyev, 150000, Un 50kg\n" +
      "• To'lov: Ali Valiyev, 50000\n" +
      "• Qarz holati: Ali Valiyev\n" +
      "• Jami qarz\n" +
      "• O'chirish: Vali Aliyev",
    time: "Bugun",
  },
];

const quickPrompts = [
  { label: "Jami qarz", value: "Jami qarz" },
  {
    label: "+ Qarzdor",
    value: "Qarzdor qo'shish: Vali Aliyev, 90 111 22 33",
  },
  { label: "+ Qarz", value: "Qarz: Ali Valiyev, 100000" },
  { label: "+ To‘lov", value: "To'lov: Ali Valiyev, 50000" },
  { label: "Holatni tekshirish", value: "Qarz holati: Ali Valiyev" },
];

export default function Chat({
  customers,
  setCustomers,
  addCustomer,
  deleteCustomer,
  addDebt,
}) {
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState("");
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const loadMessages = async () => {
      try {
        await api.migrateLegacyStorage();
        const saved = await api.get(STORAGE_KEYS.adminChat);
        if (!cancelled) {
          if (Array.isArray(saved) && saved.length > 0) setMessages(saved);
          setStorageReady(true);
        }
      } catch (error) {
        logError(error, { area: "chat-history-load" });
        if (!cancelled) {
          setStorageError("Chat tarixini yuklab bo‘lmadi.");
          setStorageReady(true);
        }
      }
    };
    loadMessages();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!storageReady || storageError) return;
    api.set(STORAGE_KEYS.adminChat, messages).catch((error) => {
      logError(error, { area: "chat-history-save" });
      setStorageError("Chat tarixini saqlab bo‘lmadi.");
    });
  }, [messages, storageError, storageReady]);

  const nowTime = () =>
    new Date().toLocaleTimeString("uz-UZ", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const findCustomerByName = (rawName) => {
    const query = rawName.trim().toLowerCase();
    if (!query) return null;
    return (
      customers.find((c) => c.name.toLowerCase() === query) ||
      customers.find((c) => c.name.toLowerCase().includes(query)) ||
      null
    );
  };

  const processAdminCommand = (rawText) => {
    const text = rawText.trim();
    const lower = text.toLowerCase();

    // 1. Jami qarz
    if (lower === "jami qarz" || lower === "jami" || lower === "statistika") {
      const total = customers.reduce(
        (sum, c) => sum + Number(c.debt || 0),
        0
      );
      const activeCount = customers.filter((c) => Number(c.debt || 0) > 0).length;
      return (
        `Jami qolgan qarzdorlik: ${formatMoney(total)}\n` +
        `Qarzi bor mijozlar: ${activeCount} / ${customers.length} ta`
      );
    }

    // 2. Qarzdor qo'shish: Ism, Telefon
    if (
      lower.startsWith("qarzdor qo'shish:") ||
      lower.startsWith("qarzdor qo‘shish:") ||
      lower.startsWith("yangi qarzdor:")
    ) {
      const body = text.split(":").slice(1).join(":").trim();
      const [namePart, phonePart] = body.split(",").map((s) => (s || "").trim());

      if (!namePart) {
        return "Iltimos, mijoz ismini kiriting. Namuna: Qarzdor qo'shish: Vali Aliyev, 90 111 22 33";
      }

      const cleanPhone = phonePart || "90 000 00 00";
      const duplicate = customers.some(
        (c) => c.phone.replace(/\s/g, "") === cleanPhone.replace(/\s/g, "")
      );
      if (duplicate) {
        return `«${cleanPhone}» raqami ro‘yxatda allaqachon mavjud.`;
      }

      addCustomer({ name: namePart, phone: cleanPhone });
      return `Yangi qarzdor qo‘shildi: ${namePart} (${cleanPhone}).`;
    }

    // 3. Qarz qo'shish: Ism, Summa[, Mahsulot]
    if (lower.startsWith("qarz:") || lower.startsWith("qarz qo'shish:") || lower.startsWith("qarz qo‘shish:")) {
      const body = text.split(":").slice(1).join(":").trim();
      const parts = body.split(",").map((s) => s.trim());
      const customerName = parts[0] || "";
      const amount = Number((parts[1] || "").replace(/\s/g, ""));
      const title = parts[2] || "Qo‘shimcha qarz";

      const target = findCustomerByName(customerName);
      if (!target) {
        return `«${customerName}» ismli qarzdor topilmadi. Avval «Qarzdor qo'shish: ...» orqali qo‘shing.`;
      }
      if (!Number.isFinite(amount) || amount <= 0) {
        return "Qarz summasini to‘g‘ri kiriting. Namuna: Qarz: Ali Valiyev, 150000";
      }

      addDebt(target.id, {
        productName: title,
        amount,
        quantity: null,
        note: "Chat orqali qo‘shildi",
      });

      const newDebt = Number(target.debt || 0) + amount;
      return (
        `${target.name} qarzi +${formatMoney(amount)} ga oshirildi (${title}).\n` +
        `Yangi qarz qoldig‘i: ${formatMoney(newDebt)}`
      );
    }

    // 4. To'lov qabul qilish: Ism, Summa
    if (lower.startsWith("to'lov:") || lower.startsWith("to‘lov:") || lower.startsWith("tolov:")) {
      const body = text.split(":").slice(1).join(":").trim();
      const parts = body.split(",").map((s) => s.trim());
      const customerName = parts[0] || "";
      const payAmount = Number((parts[1] || "").replace(/\s/g, ""));

      const target = findCustomerByName(customerName);
      if (!target) {
        return `«${customerName}» ismli qarzdor topilmadi.`;
      }
      if (!Number.isFinite(payAmount) || payAmount <= 0) {
        return "To‘lov summasini kiriting. Namuna: To'lov: Ali Valiyev, 50000";
      }
      if (payAmount > Number(target.debt || 0)) {
        return `To‘lov (${formatMoney(payAmount)}) mavjud qarzdan (${formatMoney(target.debt)}) katta bo‘lmasligi kerak.`;
      }

      const newPayment = {
        id: Date.now(),
        type: "payment",
        title: "Chat orqali to‘lov",
        amount: payAmount,
        date: getTodayISODate(),
      };

      const remaining = Number(target.debt || 0) - payAmount;

      setCustomers((prev) =>
        prev.map((c) =>
          c.id === target.id
            ? {
                ...c,
                debt: remaining,
                history: [newPayment, ...(c.history || [])],
              }
            : c
        )
      );

      return (
        `${target.name} dan ${formatMoney(payAmount)} to‘lov qabul qilindi.\n` +
        `Qolgan qarz: ${formatMoney(remaining)}`
      );
    }

    // 5. Qarz holatini tekshirish: Ism
    if (
      lower.startsWith("qarz holati:") ||
      lower.startsWith("holat:") ||
      lower.startsWith("tekshirish:")
    ) {
      const customerName = text.split(":").slice(1).join(":").trim();
      const target = findCustomerByName(customerName);
      if (!target) {
        return `«${customerName}» ismli mijoz topilmadi.`;
      }
      return (
        `Mijoz: ${target.name} (${target.phone})\n` +
        `Qolgan qarz: ${formatMoney(target.debt)}\n` +
        `Tarixdagi yozuvlar: ${(target.history || []).length} ta`
      );
    }

    // 6. Qarzdorni o'chirish: Ism
    if (lower.startsWith("o'chirish:") || lower.startsWith("o‘chirish:") || lower.startsWith("ochirish:")) {
      const customerName = text.split(":").slice(1).join(":").trim();
      const target = findCustomerByName(customerName);
      if (!target) {
        return `«${customerName}» ismli mijoz topilmadi.`;
      }
      if (!window.confirm(`«${target.name}» va uning barcha tarixini o‘chirasizmi?`)) {
        return "Mijozni o‘chirish bekor qilindi.";
      }
      deleteCustomer(target.id);
      return `«${target.name}» va uning barcha tarixi ro‘yxatdan o‘chirildi.`;
    }

    // Agar erkin matn yozilsa, o'sha ism bo'yicha qarz holatini ko'rsatishga urinish
    const maybeCustomer = findCustomerByName(text);
    if (maybeCustomer) {
      return (
        `${maybeCustomer.name} (${maybeCustomer.phone})\n` +
        `Qolgan qarz: ${formatMoney(maybeCustomer.debt)}`
      );
    }

    return (
      "Buyruq tushunilmadi. Quyidagi formatlardan birini ishlating:\n" +
      "• Qarzdor qo'shish: Ism Familiya, 90 123 45 67\n" +
      "• Qarz: Ism Familiya, 100000\n" +
      "• To'lov: Ism Familiya, 50000\n" +
      "• Qarz holati: Ism Familiya\n" +
      "• Jami qarz\n" +
      "• O'chirish: Ism Familiya"
    );
  };

  const handleSend = () => {
    const clean = input.trim();
    if (!clean) return;

    const userMsg = {
      id: Date.now(),
      sender: "admin",
      text: clean,
      time: nowTime(),
    };

    const replyText = processAdminCommand(clean);
    const botMsg = {
      id: Date.now() + 1,
      sender: "bot",
      text: replyText,
      time: nowTime(),
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput("");
  };

  const handleClearChat = () => {
    setMessages(initialMessages);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 920 }}>
      {storageError && <Alert severity="error" sx={{ mb: 2 }}>{storageError}</Alert>}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
          mb: 2.5,
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight={800} color="#173c2f">
            Admin Chat
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Barcha qarzdorlik amallarini chat orqali tez va qulay bajaring
          </Typography>
        </Box>

        <Button
          variant="outlined"
          color="inherit"
          onClick={handleClearChat}
          sx={{ borderRadius: 2.5, fontWeight: 700 }}
        >
          Chatni tozalash
        </Button>
      </Box>

      {/* Tezkor shablon tugmalar */}
      <Stack
        direction="row"
        spacing={1}
        flexWrap="wrap"
        useFlexGap
        sx={{ mb: 2 }}
      >
        {quickPrompts.map((item) => (
          <Chip
            key={item.label}
            label={item.label}
            clickable
            onClick={() => setInput(item.value)}
            sx={{
              fontWeight: 700,
              bgcolor: "white",
              color: "#173c2f",
              border: "1px solid #d4dfd9",
              "&:hover": { bgcolor: "#e8f5e9" },
            }}
          />
        ))}
      </Stack>

      <Paper
        elevation={0}
        sx={{
          borderRadius: 4,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          height: "68vh",
          minHeight: 460,
        }}
      >
        {/* Xabarlar oynasi */}
        <Box
          sx={{
            flex: 1,
            overflowY: "auto",
            p: 2.5,
            display: "flex",
            flexDirection: "column",
            gap: 1.5,
            bgcolor: "#fafcfb",
          }}
        >
          {messages.map((msg) => {
            const isAdmin = msg.sender === "admin";
            return (
              <Box
                key={msg.id}
                sx={{
                  alignSelf: isAdmin ? "flex-end" : "flex-start",
                  maxWidth: "82%",
                  px: 2,
                  py: 1.4,
                  borderRadius: 3,
                  bgcolor: isAdmin ? "#1e5b3d" : "white",
                  color: isAdmin ? "white" : "#173c2f",
                  border: isAdmin ? "none" : "1px solid #e2eae6",
                  whiteSpace: "pre-line",
                }}
              >
                <Typography variant="body2" sx={{ lineHeight: 1.55 }}>
                  {msg.text}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    mt: 0.5,
                    textAlign: "right",
                    opacity: 0.7,
                  }}
                >
                  {msg.time}
                </Typography>
              </Box>
            );
          })}
        </Box>

        <Divider />

        {/* Yozish qismi */}
        <Box sx={{ p: 2, bgcolor: "white" }}>
          <Stack direction="row" spacing={1.5}>
            <TextField
              fullWidth
              placeholder="Buyruq yozing... Masalan: Qarz: Ali Valiyev, 100000"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              autoComplete="off"
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <Button
              variant="contained"
              onClick={handleSend}
              sx={{
                bgcolor: "#1e5b3d",
                px: 3,
                borderRadius: 2.5,
                fontWeight: 700,
                "&:hover": { bgcolor: "#17462f" },
              }}
            >
              Yuborish
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Box>
  );
}