import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AppBar,
  Badge,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Chip,
  Drawer,
  IconButton,
  Menu,
  MenuItem,
  ListItemText,
  Toolbar,
  Typography,
} from "@mui/material";
import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import MenuIcon from "@mui/icons-material/Menu";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";
import useMediaScreen from "../hooks/useMediaScreen";

const DRAWER_WIDTH = 260;
const adminNavigation = [
  { label: "Qarzlar", path: "/#qarzlar", icon: <ReceiptLongOutlinedIcon /> },
  { label: "Mijozlar", path: "/customers", icon: <GroupsOutlinedIcon /> },
  { label: "Hisobot", path: "/analytics", icon: <BarChartOutlinedIcon /> },
  { label: "Jurnal", path: "/settings#faoliyat-jurnali", icon: <HistoryOutlinedIcon /> },
  { label: "Sozlama", path: "/settings", icon: <SettingsOutlinedIcon /> },
];

export default function ResponsiveLayout({
  sidebarContent,
  topRightAction,
  authUser,
  messages = [],
  onMarkThreadRead,
  children,
}) {
  const { isSmallScreen } = useMediaScreen();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationAnchor, setNotificationAnchor] = useState(null);
  const isAdmin = authUser?.role === "admin";
  const isSeller = authUser?.role === "seller";
  const isCustomer = authUser?.role === "customer";

  const unreadItems = (() => {
    if (isAdmin || isSeller) {
      const byCustomer = new Map();
      messages.forEach((message) => {
        if (message.sender !== "customer" || message.unread !== true) return;
        const key = String(message.customerId || message.customerPhoneDigits || "");
        if (!key) return;
        const current = byCustomer.get(key) || {
          customerId: message.customerId,
          customerName: message.customerName || "Mijoz",
          count: 0,
        };
        current.count += 1;
        byCustomer.set(key, current);
      });
      return Array.from(byCustomer.values());
    }

    if (isCustomer) {
      const unreadCount = messages.filter(
        (message) =>
          message.sender === "admin" &&
          message.unread === true &&
          (
            String(message.customerPhoneDigits || "") ===
              String(authUser.phoneDigits || authUser.phone?.replace(/\D/g, "").slice(-9) || "") ||
            String(message.customerId || "") === String(authUser.id || "")
          )
      ).length;
      return unreadCount
        ? [{
            customerId: authUser.id,
            customerName: "Admin",
            count: unreadCount,
          }]
        : [];
    }

    return [];
  })();
  const unreadCount = unreadItems.reduce((sum, item) => sum + item.count, 0);

  const openNotifications = (event) => setNotificationAnchor(event.currentTarget);
  const closeNotifications = () => setNotificationAnchor(null);

  const handleNotificationClick = (item) => {
    closeNotifications();
    onMarkThreadRead?.(item.customerId, isCustomer ? "customer" : "admin");
    if (isCustomer) {
      navigate("/portal#chat");
    } else if (item.customerId) {
      navigate(`/customers/${item.customerId}`);
    } else {
      navigate("/profiles");
    }
  };

  const activeNavigation = location.pathname === "/"
    ? adminNavigation[0].path
    : location.pathname === "/settings" && location.hash === "#faoliyat-jurnali"
      ? adminNavigation[3].path
      : location.pathname.startsWith("/customers")
        ? adminNavigation[1].path
        : location.pathname;

  const handleToggleDrawer = () => {
    setMobileOpen((previous) => !previous);
  };

  const handleNavigate = (path) => {
    navigate(path);
    setMobileOpen(false);
  };

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "background.default",
        overflowX: "clip",
      }}
    >
      {((!isSmallScreen) || (isSmallScreen && !isAdmin)) && (
        <Box sx={{ position: "fixed", top: 16, right: 16, zIndex: 1300 }}>
          <IconButton
            aria-label="Bildirishnomalar"
            onClick={openNotifications}
            sx={{ bgcolor: "background.paper", border: 1, borderColor: "divider" }}
          >
            <Badge badgeContent={unreadCount} color="error">
              <NotificationsNoneOutlinedIcon />
            </Badge>
          </IconButton>
        </Box>
      )}
      <Menu
        anchorEl={notificationAnchor}
        open={Boolean(notificationAnchor)}
        onClose={closeNotifications}
        slotProps={{ paper: { sx: { width: "min(360px, calc(100vw - 32px))", maxHeight: 420 } } }}
      >
        {unreadItems.length === 0 ? (
          <MenuItem disabled>
            <ListItemText primary="Yangi xabar yo‘q" />
          </MenuItem>
        ) : unreadItems.map((item) => (
          <MenuItem
            key={String(item.customerId || item.customerName)}
            onClick={() => handleNotificationClick(item)}
            sx={{ py: 1.25 }}
          >
            <ListItemText
              primary={isCustomer ? "Sizga yangi xabar keldi" : "Yangi xabar keldi"}
              secondary={`${item.customerName} · ${item.count} ta o‘qilmagan`}
              slotProps={{ primary: { fontWeight: 800 } }}
            />
          </MenuItem>
        ))}
      </Menu>
      {isSmallScreen && isAdmin && (
        <AppBar
          position="fixed"
          elevation={0}
          sx={{
            bgcolor: "primary.main",
            color: "primary.contrastText",
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <Toolbar sx={{ minHeight: 62, px: 1.5, gap: 1, justifyContent: "space-between" }}>
            <Box sx={{ minWidth: 0, display: "flex", alignItems: "center", gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 800, fontSize: 20, lineHeight: 1.1 }}>
                  Qora Daftar
                </Typography>
                <Typography noWrap variant="caption" sx={{ color: "rgba(255,255,255,0.78)" }}>
                  {authUser?.name || "Do‘kon Admini"}
                </Typography>
              </Box>
              <Chip
                size="small"
                label="ADMIN"
                sx={{
                  bgcolor: "success.main",
                  color: "common.white",
                  fontWeight: 800,
                }}
              />
            </Box>
            <Button
              color="inherit"
              onClick={handleToggleDrawer}
              endIcon={<MenuIcon />}
              aria-label="Menyuni ochish"
              sx={{ minWidth: 0, px: 1, whiteSpace: "nowrap" }}
            >
              Menyu
            </Button>
            <IconButton
              color="inherit"
              aria-label="Bildirishnomalar"
              onClick={openNotifications}
            >
              <Badge badgeContent={unreadCount} color="error">
                <NotificationsNoneOutlinedIcon />
              </Badge>
            </IconButton>
            {topRightAction}
          </Toolbar>
        </AppBar>
      )}

      {isSmallScreen && isAdmin ? (
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleToggleDrawer}
          ModalProps={{ keepMounted: true }}
          sx={{
            "& .MuiDrawer-paper": {
              width: DRAWER_WIDTH,
              maxWidth: "82vw",
              boxSizing: "border-box",
              border: 0,
            },
          }}
        >
          <Box sx={{ height: "100%" }} onClick={() => setMobileOpen(false)}>
            {sidebarContent}
          </Box>
        </Drawer>
      ) : !isSmallScreen ? (
        <Box component="aside" sx={{ width: DRAWER_WIDTH, flexShrink: 0 }}>
          <Box
            sx={{
              position: "fixed",
              insetBlock: 0,
              left: 0,
              width: DRAWER_WIDTH,
              overflowY: "auto",
            }}
          >
            {sidebarContent}
          </Box>
        </Box>
      ) : null}

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: isSmallScreen ? "100%" : `calc(100% - ${DRAWER_WIDTH}px)`,
          minWidth: 0,
          pt: isSmallScreen && isAdmin ? "76px" : { xs: 1.5, md: 3 },
          pb: isSmallScreen && isAdmin ? "88px" : { xs: 2, md: 4 },
          px: { xs: 1.5, md: 3 },
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 1232, mx: "auto" }}>
          {children}
        </Box>
      </Box>

      {isSmallScreen && isAdmin && (
        <BottomNavigation
          showLabels
          value={activeNavigation}
          onChange={(_event, path) => handleNavigate(path)}
          sx={{
            position: "fixed",
            insetInline: 0,
            bottom: 0,
            zIndex: (theme) => theme.zIndex.appBar,
            height: 64,
          }}
        >
          {adminNavigation.map((item) => (
            <BottomNavigationAction
              key={item.path}
              value={item.path}
              label={item.label}
              icon={item.icon}
            />
          ))}
        </BottomNavigation>
      )}
    </Box>
  );
}
