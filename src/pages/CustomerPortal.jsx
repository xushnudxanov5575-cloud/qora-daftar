import { useMemo, useState } from "react";
import {
  Box,
  Typography,
  Paper,
  TextField,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Alert,
  Stack,
  Grid,
  LinearProgress,
  Divider,
} from "@mui/material";
import PhoneField from "../components/PhoneField";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
  isValidUzPhone,
} from "../utils/textHelpers";
import {
  getCustomerDebtSummaries,
  getCustomerTotalPaid,
  isDebtOverdue,
} from "../utils/debtUtils";

const formatMoney = (amount) =>
  new Intl.NumberFormat("uz-UZ").format(amount) + " so‘m";

export default function CustomerPortal({
  authUser,
  onUpdateCustomerAccount,
  customers,
  messages = [],
  onSendMessage,
  onAcknowledgeDebt,
  onLogout,
}) {
  const [activeTab, setActiveTab] = useState("debts"); // "debts" | "chat" | "profile"
  const [historyFilter, setHistoryFilter] = useState("all");

  // Profil tahrirlash maydonlari
  const [editName, setEditName] = useState(authUser?.name || "");
  const [editPhone, setEditPhone] = useState(authUser?.phone || "");
  const [editAddress, setEditAddress] = useState(authUser?.address || "");
  const [editPassword, setEditPassword] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Mijoz chat matni
  const [chatInput, setChatInput] = useState("");
  const [acknowledgementNotes, setAcknowledgementNotes] = useState({});

  const userPhoneDigits = extractUzLocalDigits(authUser?.phone || "");

  const matchedCustomer = useMemo(() => {
    if (!userPhoneDigits) return null;
    return (
      customers.find(
        (c) => extractUzLocalDigits(c.phone || "") === userPhoneDigits
      ) || null
    );
  }, [customers, userPhoneDigits]);

  const myMessages = useMemo(() => {
    return messages.filter(
      (m) =>
        (userPhoneDigits && String(m.customerPhoneDigits) === userPhoneDigits) ||
        (matchedCustomer && String(m.customerId) === String(matchedCustomer.id))
    );
  }, [messages, userPhoneDigits, matchedCustomer]);

  const debtSummaries = useMemo(
    () => getCustomerDebtSummaries(matchedCustomer),
    [matchedCustomer]
  );

  const debtStats = useMemo(() => {
    if (!matchedCustomer) {
      return {
        totalTaken: 0,
        totalPaid: 0,
        remaining: 0,
        paidPercent: 100,
      };
    }

    const totalTaken = debtSummaries.reduce(
      (sum, debt) => sum + Number(debt.originalAmount || 0),
      0
    );
    const totalPaid = getCustomerTotalPaid(matchedCustomer);
    const remaining = Number(matchedCustomer.debt || 0);
    const totalBase = Math.max(totalTaken, remaining + totalPaid);
    const paidPercent =
      totalBase > 0
        ? Math.min(100, Math.round((totalPaid / totalBase) * 100))
        : 100;

    return {
      totalTaken: totalBase,
      totalPaid,
      remaining,
      paidPercent,
    };
  }, [matchedCustomer, debtSummaries]);

  const filteredHistory = useMemo(() => {
    const list = matchedCustomer?.history || [];
    if (historyFilter === "debt") {
      return list.filter((item) => item.type !== "payment");
    }
    if (historyFilter === "payment") {
      return list.filter((item) => item.type === "payment");
    }
    return list;
  }, [matchedCustomer, historyFilter]);

  const handleSaveProfile = () => {
    const cleanName = editName.trim();
    const cleanPhone = formatUzPhoneInput(editPhone);
    const cleanPass = editPassword.trim();

    if (!cleanName || !cleanPhone) {
      setProfileError("Ism va telefon raqami bo‘sh bo‘lmasligi kerak");
      return;
    }
    if (!isValidUzPhone(cleanPhone)) {
      setProfileError("Telefon raqamini to‘liq kiriting (9 ta raqam)");
      return;
    }
    if (cleanPass && cleanPass.length < 4) {
      setProfileError("Parol kamida 4 ta belgidan iborat bo‘lishi kerak");
      return;
    }

    const saved = onUpdateCustomerAccount({
      ...authUser,
      name: cleanName,
      phone: cleanPhone,
      address: editAddress.trim(),
      password: cleanPass,
    });
    if (saved === false) {
      setProfileError("Telefon raqami boshqa akkauntda ishlatilgan");
      return;
    }

    setProfileError("");
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3000);
  };

  const handleSendChat = () => {
    const clean = chatInput.trim();
    if (!clean || !onSendMessage) return;

    onSendMessage({
      customerId: matchedCustomer?.id || authUser.id,
      customerPhone: authUser.phone,
      customerName: authUser.name,
      sender: "customer",
      text: clean,
    });
    setChatInput("");
  };

  const submitDebtAcknowledgement = (debt, confirmed) => {
    if (!matchedCustomer || debt.isLegacyBalance || !onAcknowledgeDebt) return;
    onAcknowledgeDebt(matchedCustomer.id, debt.id, {
      confirmed,
      note: acknowledgementNotes[debt.id] ?? debt.customerAcknowledgement?.note ?? "",
    });
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 960 }}>
      <Paper
        elevation={0}
        sx={{
          p: 3,
          mb: 3,
          borderRadius: 4,
          background: "linear-gradient(135deg, #173c2f, #2f7255)",
          color: "white",
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 2,
          }}
        >
          <Box>
            <Chip
              size="small"
              label="MIJOZ SHAXSIY KABINETI"
              sx={{
                fontWeight: 800,
                bgcolor: "rgba(255,255,255,0.18)",
                color: "white",
                mb: 1,
              }}
            />
            <Typography variant="h4" fontWeight={800}>
              {authUser?.name}
            </Typography>
            <Typography sx={{ color: "rgba(255,255,255,0.85)", mt: 0.5 }}>
              Telefon:{" "}
              <strong>
                {formatUzPhoneInput(authUser?.phone) || authUser?.phone}
              </strong>
              {authUser?.address ? ` • Manzil: ${authUser.address}` : ""}
            </Typography>
          </Box>

          <Button
            variant="contained"
            onClick={onLogout}
            sx={{
              bgcolor: "white",
              color: "#173c2f",
              fontWeight: 800,
              borderRadius: 3,
              px: 2.5,
              "&:hover": { bgcolor: "#e8f5e9" },
            }}
          >
            Akkauntdan chiqish
          </Button>
        </Box>
      </Paper>

      <Stack
        direction="row"
        spacing={1.5}
        useFlexGap
        sx={{ mb: 3, flexWrap: "wrap" }}
      >
        <Button
          variant={activeTab === "debts" ? "contained" : "outlined"}
          onClick={() => setActiveTab("debts")}
          sx={{
            borderRadius: 3,
            fontWeight: 700,
            bgcolor: activeTab === "debts" ? "#173c2f" : "white",
            borderColor: "#173c2f",
            color: activeTab === "debts" ? "white" : "#173c2f",
          }}
        >
          Qarzlarim va tarix
        </Button>

        <Button
          variant={activeTab === "chat" ? "contained" : "outlined"}
          onClick={() => setActiveTab("chat")}
          sx={{
            borderRadius: 3,
            fontWeight: 700,
            bgcolor: activeTab === "chat" ? "#173c2f" : "white",
            borderColor: "#173c2f",
            color: activeTab === "chat" ? "white" : "#173c2f",
          }}
        >
          Admin bilan chat ({myMessages.length})
        </Button>

        <Button
          variant={activeTab === "profile" ? "contained" : "outlined"}
          onClick={() => setActiveTab("profile")}
          sx={{
            borderRadius: 3,
            fontWeight: 700,
            bgcolor: activeTab === "profile" ? "#173c2f" : "white",
            borderColor: "#173c2f",
            color: activeTab === "profile" ? "white" : "#173c2f",
          }}
        >
          Shaxsiy profil va parol
        </Button>
      </Stack>

      {activeTab === "debts" && (
        <Box>
          {matchedCustomer ? (
            <>
              <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} md={4}>
                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: 4 }}>
                    <Typography color="text.secondary" variant="body2">
                      Qolgan joriy qarz
                    </Typography>
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      color="#b45309"
                      sx={{ mt: 0.5 }}
                    >
                      {formatMoney(debtStats.remaining)}
                    </Typography>
                  </Paper>
                </Grid>

                <Grid item xs={12} md={4}>
                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: 4 }}>
                    <Typography color="text.secondary" variant="body2">
                      Jami to‘langan summa
                    </Typography>
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      color="#1e5b3d"
                      sx={{ mt: 0.5 }}
                    >
                      {formatMoney(debtStats.totalPaid)}
                    </Typography>
                  </Paper>
                </Grid>

                <Grid item xs={12} md={4}>
                  <Paper elevation={0} sx={{ p: 2.5, borderRadius: 4 }}>
                    <Typography color="text.secondary" variant="body2">
                      Qarzni yopish ko‘rsatkichi
                    </Typography>
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      color="#173c2f"
                      sx={{ mt: 0.5, mb: 1 }}
                    >
                      {debtStats.paidPercent}% to‘langan
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={debtStats.paidPercent}
                      sx={{
                        height: 8,
                        borderRadius: 4,
                        bgcolor: "#e8f5e9",
                        "& .MuiLinearProgress-bar": { bgcolor: "#1e5b3d" },
                      }}
                    />
                  </Paper>
                </Grid>
              </Grid>

              <Paper elevation={0} sx={{ p: { xs: 2, sm: 3 }, mb: 3, borderRadius: 4 }}>
                <Typography variant="h6" fontWeight={800} color="#173c2f">
                  Har bir qarz tafsiloti
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                  To‘lovlar va qaytarish sanalarini shu yerda tekshirishingiz mumkin.
                </Typography>

                <Stack spacing={1.5}>
                  {debtSummaries.map((debt) => {
                    const debtPayments = debt.paymentHistory || [];
                    const acknowledgement = debt.customerAcknowledgement;
                    const savedNote =
                      acknowledgementNotes[debt.id] ?? acknowledgement?.note ?? "";

                    return (
                      <Paper
                        key={debt.id}
                        variant="outlined"
                        sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 3, borderColor: "#e1e9e4" }}
                      >
                        <Stack
                          direction={{ xs: "column", sm: "row" }}
                          spacing={1}
                          sx={{
                            justifyContent: "space-between",
                            alignItems: { xs: "stretch", sm: "flex-start" },
                          }}
                        >
                          <Box sx={{ minWidth: 0 }}>
                            <Typography fontWeight={800} sx={{ overflowWrap: "anywhere" }}>
                              {debt.title || "Qarz"}
                            </Typography>
                            <Typography variant="caption" color="text.secondary">
                              Sana: {debt.date || "—"}
                              {debt.dueDate ? ` · Qaytarish: ${debt.dueDate}` : ""}
                            </Typography>
                          </Box>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            useFlexGap
                            sx={{ flexWrap: "wrap" }}
                          >
                            <Chip
                              size="small"
                              label={isDebtOverdue(debt) ? "Muddati o‘tgan" : debt.remainingAmount <= 0 ? "To‘langan" : "Faol"}
                              color={isDebtOverdue(debt) ? "error" : debt.remainingAmount <= 0 ? "success" : "warning"}
                            />
                            {acknowledgement?.confirmed && (
                              <Chip size="small" color="info" label="Ko‘rdim deb tasdiqlangan" />
                            )}
                          </Stack>
                        </Stack>

                        <Box
                          sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
                            gap: 1,
                            mt: 1.5,
                            p: 1.25,
                            borderRadius: 2,
                            bgcolor: "#f5f8f6",
                          }}
                        >
                          <Typography variant="body2">
                            Boshlang‘ich: <strong>{formatMoney(debt.originalAmount)}</strong>
                          </Typography>
                          <Typography variant="body2">
                            To‘langan: <strong>{formatMoney(debt.paidAmount)}</strong>
                          </Typography>
                          <Typography variant="body2">
                            Qoldiq: <strong>{formatMoney(debt.remainingAmount)}</strong>
                          </Typography>
                        </Box>

                        {debtPayments.length > 0 ? (
                          <Box sx={{ mt: 1.5 }}>
                            <Typography variant="body2" fontWeight={700}>
                              To‘lovlar tarixi
                            </Typography>
                            {debtPayments.map((payment) => (
                              <Typography
                                key={payment.id}
                                variant="body2"
                                color="text.secondary"
                                sx={{ mt: 0.5 }}
                              >
                                {payment.date} · {formatMoney(payment.amount)}
                                {payment.title ? ` · ${payment.title}` : ""}
                              </Typography>
                            ))}
                          </Box>
                        ) : debt.paidAmount > 0 ? (
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                            Oldingi to‘lovlar umumiy tarixda ko‘rsatilgan.
                          </Typography>
                        ) : null}

                        {acknowledgement?.note && (
                          <Alert severity="info" sx={{ mt: 1.5 }}>
                            Sizning izohingiz: {acknowledgement.note}
                          </Alert>
                        )}

                        {debt.isLegacyBalance ? (
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
                            Bu eski yozuvlardan yig‘ilgan umumiy qoldiq.
                          </Typography>
                        ) : (
                          <Stack
                            direction={{ xs: "column", sm: "row" }}
                            spacing={1}
                            sx={{ mt: 1.5 }}
                          >
                            <TextField
                              fullWidth
                              size="small"
                              label="Izoh qoldirish (ixtiyoriy)"
                              value={savedNote}
                              onChange={(event) =>
                                setAcknowledgementNotes((previous) => ({
                                  ...previous,
                                  [debt.id]: event.target.value,
                                }))
                              }
                            />
                            <Button
                              variant="outlined"
                              onClick={() => submitDebtAcknowledgement(debt, false)}
                              disabled={!savedNote.trim()}
                            >
                              Izoh yuborish
                            </Button>
                            <Button
                              variant="contained"
                              onClick={() => submitDebtAcknowledgement(debt, true)}
                              sx={{ bgcolor: "#1e5b3d", whiteSpace: "nowrap" }}
                            >
                              Tasdiqlayman / Ko‘rdim
                            </Button>
                          </Stack>
                        )}
                      </Paper>
                    );
                  })}
                  {debtSummaries.length === 0 && (
                    <Alert severity="success">Sizda hozircha qarz yozilmagan.</Alert>
                  )}
                </Stack>
              </Paper>

              <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 1.5,
                    mb: 2,
                  }}
                >
                  <Typography variant="h6" fontWeight={800} color="#173c2f">
                    Barcha qarz va to‘lovlar tarixi
                  </Typography>

                  <Stack direction="row" spacing={1}>
                    <Chip
                      label="Barchasi"
                      clickable
                      onClick={() => setHistoryFilter("all")}
                      color={historyFilter === "all" ? "primary" : "default"}
                    />
                    <Chip
                      label="Qarzlar"
                      clickable
                      onClick={() => setHistoryFilter("debt")}
                      color={historyFilter === "debt" ? "warning" : "default"}
                    />
                    <Chip
                      label="To‘lovlar"
                      clickable
                      onClick={() => setHistoryFilter("payment")}
                      color={
                        historyFilter === "payment" ? "success" : "default"
                      }
                    />
                  </Stack>
                </Box>

                <TableContainer>
                  <Table>
                    <TableHead>
                      <TableRow>
                        <TableCell>Sana</TableCell>
                        <TableCell>Turi</TableCell>
                        <TableCell>Mahsulot / Tavsif</TableCell>
                        <TableCell align="right">Summa</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredHistory.map((item) => {
                        const isPayment = item.type === "payment";
                        return (
                          <TableRow key={item.id}>
                            <TableCell>{item.date}</TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                label={isPayment ? "To‘lov" : "Qarz"}
                                sx={{
                                  fontWeight: 700,
                                  bgcolor: isPayment ? "#e8f5e9" : "#fff1e6",
                                  color: isPayment ? "#1e5b3d" : "#b45309",
                                }}
                              />
                            </TableCell>
                            <TableCell>
                              <Typography fontWeight={600}>
                                {item.title || "Yozuv"}
                              </Typography>
                              {item.note && (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  {item.note}
                                </Typography>
                              )}
                            </TableCell>
                            <TableCell align="right">
                              <Typography
                                fontWeight={700}
                                color={isPayment ? "#1e5b3d" : "#b45309"}
                              >
                                {isPayment ? "-" : "+"}
                                {formatMoney(item.amount)}
                              </Typography>
                            </TableCell>
                          </TableRow>
                        );
                      })}

                      {filteredHistory.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} align="center">
                            Bu bo‘limda yozuvlar topilmadi
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Paper>
            </>
          ) : (
            <Paper elevation={0} sx={{ p: 3, borderRadius: 4 }}>
              <Alert severity="success">
                Sizning <strong>{authUser?.phone}</strong> raqamingiz bo‘yicha
                do‘konda hozircha qarz yozilmagan (0 so‘m).
              </Alert>
            </Paper>
          )}
        </Box>
      )}

      {activeTab === "chat" && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 4, maxWidth: 740 }}>
          <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 0.5 }}>
            Do‘kon admini bilan chat
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Admin sizning profilingiz ichidan yozgan xabarlar shu yerda
            ko‘rinadi, siz yozgan xabarlar esa admin profilida ko‘rinadi.
          </Typography>

          <Divider sx={{ mb: 2 }} />

          <Box
            sx={{
              maxHeight: 320,
              overflowY: "auto",
              p: 2,
              mb: 2,
              borderRadius: 3,
              bgcolor: "#fafcfb",
              border: "1px solid #e2eae6",
              display: "flex",
              flexDirection: "column",
              gap: 1.2,
            }}
          >
            {myMessages.map((msg) => {
              const isCustomer = msg.sender === "customer";
              return (
                <Box
                  key={msg.id}
                  sx={{
                    alignSelf: isCustomer ? "flex-end" : "flex-start",
                    maxWidth: "80%",
                    px: 2,
                    py: 1.2,
                    borderRadius: 3,
                    bgcolor: isCustomer ? "#b45309" : "white",
                    color: isCustomer ? "white" : "#173c2f",
                    border: isCustomer ? "none" : "1px solid #d9e4de",
                  }}
                >
                  <Typography variant="caption" sx={{ opacity: 0.78, fontWeight: 700 }}>
                    {isCustomer ? "Siz" : "Do‘kon Admini"}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.3 }}>
                    {msg.text}
                  </Typography>
                  <Typography
                    variant="caption"
                    sx={{ display: "block", textAlign: "right", opacity: 0.65, mt: 0.3 }}
                  >
                    {msg.time}
                  </Typography>
                </Box>
              );
            })}

            {myMessages.length === 0 && (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textAlign: "center", py: 3 }}
              >
                Hozircha xabarlar yo‘q. Adminga birinchi xabarni yozing.
              </Typography>
            )}
          </Box>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
            <TextField
              fullWidth
              placeholder="Adminga xabar yozing..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendChat();
                }
              }}
            />
            <Button
              variant="contained"
              onClick={handleSendChat}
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
        </Paper>
      )}

      {activeTab === "profile" && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 4, maxWidth: 600 }}>
          <Typography variant="h6" fontWeight={800} color="#173c2f" sx={{ mb: 0.5 }}>
            Profil ma’lumotlarini tahrirlash
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Akkauntingiz brauzerda saqlanadi — chiqib ketganingizda ham
            o‘chib ketmaydi.
          </Typography>

          <TextField
            fullWidth
            label="Ism va familiya"
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            sx={{ mb: 2 }}
          />

          <PhoneField
            label="Telefon raqami"
            value={editPhone}
            onChange={setEditPhone}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            label="Manzil"
            value={editAddress}
            onChange={(e) => setEditAddress(e.target.value)}
            sx={{ mb: 2 }}
          />

          <TextField
            fullWidth
            type="password"
            label="Kirish paroli"
            value={editPassword}
            onChange={(e) => setEditPassword(e.target.value)}
            sx={{ mb: 2 }}
          />

          {profileError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {profileError}
            </Alert>
          )}

          {profileSaved && (
            <Alert severity="success" sx={{ mb: 2 }}>
              Profil ma’lumotlari muvaffaqiyatli yangilandi!
            </Alert>
          )}

          <Button
            variant="contained"
            onClick={handleSaveProfile}
            sx={{
              bgcolor: "#1e5b3d",
              borderRadius: 2.5,
              fontWeight: 700,
              px: 3,
              py: 1.2,
              "&:hover": { bgcolor: "#17462f" },
            }}
          >
            O‘zgarishlarni saqlash
          </Button>
        </Paper>
      )}
    </Box>
  );
}