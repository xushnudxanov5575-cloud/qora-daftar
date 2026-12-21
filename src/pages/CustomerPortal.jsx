import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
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
  LinearProgress,
  Divider,
  BottomNavigation,
  BottomNavigationAction,
} from "@mui/material";
import PhoneField from "../components/PhoneField";
import PasswordField from "../components/PasswordField";
import CommentDialog from "../components/CommentDialog";
import DueReminderBanner from "../components/DueReminderBanner";
import ReceiptDialog from "../components/ReceiptDialog";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import PaymentsOutlinedIcon from "@mui/icons-material/PaymentsOutlined";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import PersonOutlineOutlinedIcon from "@mui/icons-material/PersonOutlineOutlined";
import {
  extractUzLocalDigits,
  formatUzPhoneInput,
} from "../utils/textHelpers";
import { customerProfileSchema } from "../utils/validation";
import { logError } from "../utils/logger.js";
import {
  getCustomerDebtSummaries,
  getCustomerTotalPaid,
  isDebtOverdue,
} from "../utils/debtUtils";

import { formatMoney } from "../utils/formatters";

export default function CustomerPortal({
  authUser,
  onUpdateCustomerAccount,
  customers,
  messages = [],
  onSendMessage,
  onMarkThreadRead,
  onAcknowledgeDebt,
  onLogout,
  shopName = "Qora Daftar",
}) {
  const location = useLocation();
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
  const [commentDebt, setCommentDebt] = useState(null);
  const [receiptTarget, setReceiptTarget] = useState(null);

  const userPhoneDigits = extractUzLocalDigits(authUser?.phone || "");

  const matchedCustomer = useMemo(() => {
    if (!userPhoneDigits) return null;
    return (
      customers.find(
        (c) => extractUzLocalDigits(c.phone || "") === userPhoneDigits
      ) || null
    );
  }, [customers, userPhoneDigits]);

  useEffect(() => {
    if (location.hash === "#chat") setActiveTab("chat");
  }, [location.hash]);

  useEffect(() => {
    if (activeTab === "chat") onMarkThreadRead?.(matchedCustomer?.id || authUser?.id, "customer");
  }, [activeTab, matchedCustomer?.id, authUser?.id, onMarkThreadRead]);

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

  const handleSaveProfile = async () => {
    const validation = customerProfileSchema.safeParse({
      name: editName,
      phone: editPhone,
      password: editPassword,
    });
    if (!validation.success) {
      setProfileError(validation.error.issues[0]?.message);
      return;
    }
    const { name: cleanName, phone: cleanPhone, password: cleanPass } =
      validation.data;

    let saved;
    try {
      saved = await onUpdateCustomerAccount({
        ...authUser,
        name: cleanName,
        phone: cleanPhone,
        address: editAddress.trim(),
        password: cleanPass,
      });
    } catch (error) {
      logError(error, { area: "customer-profile-save" });
      setProfileError("Profilni saqlab bo‘lmadi. Qayta urinib ko‘ring.");
      return;
    }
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

  const submitDebtAcknowledgement = (debt, confirmed, note, status = confirmed ? "confirmed" : "comment") => {
    if (!matchedCustomer || debt.isLegacyBalance || !onAcknowledgeDebt) return;
    onAcknowledgeDebt(matchedCustomer.id, debt.id, {
      confirmed,
      note,
      status,
    });
  };

  const openReceipt = (debt) => {
    setReceiptTarget({
      debt,
      payments: debt.paymentHistory || [],
      receiptNumber: `QD-${debt.id}`,
      printedAt: new Date().toLocaleString("uz-UZ"),
    });
  };

  return (
    <Box
      sx={{
        p: { xs: 1.5, md: 0 },
        pb: { xs: "84px", md: 0 },
        maxWidth: 1232,
        mx: "auto",
      }}
    >
      <Paper
        sx={{
          p: { xs: 2, md: 2.5 },
          mb: 2,
          bgcolor: "primary.main",
          borderColor: "primary.main",
          color: "primary.contrastText",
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
            <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: "center" }}>
              <Typography variant="h5" sx={{ color: "inherit" }}>
                {shopName || "Qora Daftar"}
              </Typography>
              <Chip size="small" color="warning" label="MIJOZ" />
            </Stack>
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
            variant="outlined"
            onClick={onLogout}
            sx={{
              color: "inherit",
              borderColor: "rgba(255,255,255,0.6)",
              "&:hover": {
                borderColor: "common.white",
                bgcolor: "rgba(255,255,255,0.08)",
              },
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
        sx={{ mb: 2, flexWrap: "wrap", display: { xs: "none", md: "flex" } }}
      >
        <Button
          variant={activeTab === "debts" ? "contained" : "outlined"}
          onClick={() => setActiveTab("debts")}
        >
          Qarzlarim va tarix
        </Button>

        <Button
          variant={activeTab === "chat" ? "contained" : "outlined"}
          onClick={() => setActiveTab("chat")}
        >
          Admin bilan chat ({myMessages.length})
        </Button>

        <Button
          variant={activeTab === "profile" ? "contained" : "outlined"}
          onClick={() => setActiveTab("profile")}
        >
          Shaxsiy profil va parol
        </Button>
      </Stack>

      {activeTab === "debts" && (
        <Box>
          {matchedCustomer ? (
            <>
              <DueReminderBanner customers={[matchedCustomer]} />
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 1.5,
                  mb: 2,
                }}
              >
                  <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, minHeight: 112 }}>
                    <Typography variant="overline" color="text.secondary">
                      QOLGAN QARZ
                    </Typography>
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      color="warning.main"
                      sx={{ mt: 0.5, overflowWrap: "anywhere" }}
                    >
                      {formatMoney(debtStats.remaining)}
                    </Typography>
                  </Paper>

                  <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, minHeight: 112 }}>
                    <Typography variant="overline" color="text.secondary">
                      TO‘LANGAN
                    </Typography>
                    <Typography
                      variant="h5"
                      fontWeight={800}
                      color="secondary.main"
                      sx={{ mt: 0.5, overflowWrap: "anywhere" }}
                    >
                      {formatMoney(debtStats.totalPaid)}
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={debtStats.paidPercent}
                      sx={{
                        mt: 1,
                        height: 6,
                        borderRadius: 4,
                        bgcolor: "success.light",
                        "& .MuiLinearProgress-bar": { bgcolor: "secondary.main" },
                      }}
                    />
                  </Paper>
              </Box>

              <Paper sx={{ p: { xs: 1.5, sm: 2.5 }, mb: 2 }}>
                <Typography variant="h6" color="text.primary">
                  Har bir qarz tafsiloti
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                  To‘lovlar va qaytarish sanalarini shu yerda tekshirishingiz mumkin.
                </Typography>

                <Stack spacing={1.5}>
                  {debtSummaries.map((debt) => {
                    const debtPayments = debt.paymentHistory || [];
                    const acknowledgement = debt.customerAcknowledgement;

                    return (
                      <Paper
                        key={debt.id}
                        variant="outlined"
                        sx={{ p: { xs: 1.5, sm: 2 }, borderColor: "divider" }}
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
                            {debt.items?.map((item, index) => (
                              <Typography
                                key={`${debt.id}-item-${index}`}
                                variant="body2"
                                color="text.secondary"
                              >
                                {item.name} · {item.quantity} × {formatMoney(item.unitPrice)} = {formatMoney(item.total)}
                              </Typography>
                            ))}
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
                            {acknowledgement?.status === "rejected" && (
                              <Chip size="small" color="error" label="Qarzni rad etgan" />
                            )}
                            {acknowledgement?.status === "comment" && (
                              <Chip size="small" color="warning" label="Izoh yuborilgan" />
                            )}
                          </Stack>
                        </Stack>

                        <Box
                          sx={{
                            display: "grid",
                            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                            gap: 1,
                            mt: 1.5,
                            p: 1.25,
                            borderRadius: 2,
                            bgcolor: "background.default",
                          }}
                        >
                          <Typography variant="body2">
                            Berilgan / muddat
                            <br />
                            <strong>
                              {formatMoney(debt.originalAmount)} · {debt.dueDate || "—"}
                            </strong>
                          </Typography>
                          <Typography variant="body2">
                            Qolgan
                            <br />
                            <strong>{formatMoney(debt.remainingAmount)}</strong>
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
                          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
                            {acknowledgement?.confirmed ? (
                              <>
                                <Button
                                  variant="outlined"
                                  onClick={() =>
                                    document
                                      .getElementById("customer-history")
                                      ?.scrollIntoView({ behavior: "smooth" })
                                  }
                                >
                                  Tarix
                                </Button>
                                <Button variant="outlined" onClick={() => openReceipt(debt)}>
                                  Chek
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  variant="contained"
                                  onClick={() => submitDebtAcknowledgement(debt, true, "")}
                                >
                                  Tasdiqlash
                                </Button>
                                <Button
                                  variant="outlined"
                                  color="error"
                                  onClick={() =>
                                    submitDebtAcknowledgement(
                                      debt,
                                      false,
                                      "",
                                      "rejected"
                                    )
                                  }
                                >
                                  Rad etish
                                </Button>
                                <Button
                                  variant="outlined"
                                  onClick={() => setCommentDebt(debt)}
                                >
                                  Izoh
                                </Button>
                              </>
                            )}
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

              <Paper id="customer-history" sx={{ p: { xs: 1.5, md: 2.5 } }}>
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
                  <Typography variant="h6" color="text.primary">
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
                                  bgcolor: isPayment ? "success.light" : "warning.light",
                                  color: isPayment ? "success.dark" : "warning.main",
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
                                color={isPayment ? "secondary.main" : "warning.main"}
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
          <Typography variant="h6" color="text.primary" sx={{ mb: 0.5 }}>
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
              bgcolor: "background.default",
              border: 1,
              borderColor: "divider",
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
                    bgcolor: isCustomer ? "warning.main" : "background.paper",
                    color: isCustomer ? "common.white" : "text.primary",
                    border: 1,
                    borderColor: isCustomer ? "warning.main" : "divider",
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
              autoComplete="off"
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
              color="secondary"
            >
              Yuborish
            </Button>
          </Stack>
        </Paper>
      )}

      {activeTab === "profile" && (
        <Paper elevation={0} sx={{ p: 3, borderRadius: 4, maxWidth: 600 }}>
          <Typography variant="h6" color="text.primary" sx={{ mb: 0.5 }}>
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
            autoComplete="name"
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
            autoComplete="street-address"
            sx={{ mb: 2 }}
          />

          <PasswordField
            fullWidth
            label="Kirish paroli"
            value={editPassword}
            onChange={(e) => setEditPassword(e.target.value)}
            autoComplete="new-password"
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
            color="secondary"
          >
            O‘zgarishlarni saqlash
          </Button>
        </Paper>
      )}
      <CommentDialog
        key={`${Boolean(commentDebt)}-${commentDebt?.id || "none"}`}
        open={Boolean(commentDebt)}
        debt={commentDebt}
        onClose={() => setCommentDebt(null)}
        onSubmit={(confirmed, note, status) =>
          submitDebtAcknowledgement(commentDebt, confirmed, note, status)
        }
      />
      <ReceiptDialog
        open={Boolean(receiptTarget && matchedCustomer)}
        target={receiptTarget}
        customer={matchedCustomer || { name: "", phone: "", debt: 0 }}
        shopName={shopName}
        debtSummaries={debtSummaries}
        totalPaid={debtStats.totalPaid}
        onClose={() => setReceiptTarget(null)}
      />
      <BottomNavigation
        showLabels
        value={
          activeTab === "debts" && historyFilter === "payment"
            ? "payments"
            : activeTab === "chat"
              ? "reminders"
              : activeTab
        }
        onChange={(_event, value) => {
          if (value === "payments") {
            setActiveTab("debts");
            setHistoryFilter("payment");
          } else if (value === "reminders") {
            setActiveTab("chat");
          } else {
            setActiveTab(value);
            if (value === "debts") setHistoryFilter("all");
          }
        }}
        sx={{
          display: { xs: "flex", md: "none" },
          position: "fixed",
          insetInline: 0,
          bottom: 0,
          zIndex: (theme) => theme.zIndex.appBar,
          height: 64,
          pb: "env(safe-area-inset-bottom)",
        }}
      >
        <BottomNavigationAction
          value="debts"
          label="Qarzlarim"
          icon={<ReceiptLongOutlinedIcon />}
        />
        <BottomNavigationAction
          value="payments"
          label="To‘lovlar"
          icon={<PaymentsOutlinedIcon />}
        />
        <BottomNavigationAction
          value="reminders"
          label="Eslatmalar"
          icon={<NotificationsOutlinedIcon />}
        />
        <BottomNavigationAction
          value="profile"
          label="Profil"
          icon={<PersonOutlineOutlinedIcon />}
        />
      </BottomNavigation>
    </Box>
  );
}