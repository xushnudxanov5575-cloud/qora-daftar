import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Typography,
  List,
  ListItemButton,
  ListItemText,
  Divider,
  Chip,
  Button,
} from "@mui/material";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import BarChartOutlinedIcon from "@mui/icons-material/BarChartOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import SettingsOutlinedIcon from "@mui/icons-material/SettingsOutlined";

const adminMenuItems = [
  { label: "Bosh sahifa", path: "/", icon: <HomeOutlinedIcon /> },
  { label: "Qarzlar", path: "/#qarzlar", icon: <ReceiptLongOutlinedIcon />, badge: "count" },
  { label: "Mijozlar", path: "/customers", icon: <GroupsOutlinedIcon /> },
  { label: "Hisobotlar", path: "/analytics", icon: <BarChartOutlinedIcon /> },
  { label: "Faoliyat jurnali", path: "/settings#faoliyat-jurnali", icon: <HistoryOutlinedIcon /> },
  { label: "Sozlamalar", path: "/settings", icon: <SettingsOutlinedIcon /> },
];

const customerMenuItems = [
  { label: "Qarzlarim", path: "/portal", icon: <ReceiptLongOutlinedIcon /> },
];

const sellerMenuItems = [
  { label: "Bosh sahifa", path: "/", icon: <HomeOutlinedIcon /> },
  { label: "Qarzlar", path: "/#qarzlar", icon: <ReceiptLongOutlinedIcon />, badge: "count" },
  { label: "Mijozlar", path: "/customers", icon: <GroupsOutlinedIcon /> },
  { label: "Hisobotlar", path: "/analytics", icon: <BarChartOutlinedIcon /> },
];

export default function Sidebar({
  customers = [],
  shopName = "Qora Daftar",
  authUser,
  onSwitchRole,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const isAdmin = authUser?.role === "admin";
  const isSeller = authUser?.role === "seller";
  const menuItems = isAdmin
    ? adminMenuItems
    : isSeller
      ? sellerMenuItems
      : customerMenuItems;

  const activeDebtorsCount = customers.filter(
    (c) => Number(c.debt || 0) > 0
  ).length;

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        minHeight: "100vh",
        bgcolor: "primary.main",
        color: "white",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        p: 2.5,
      }}
    >
      <Box>
        <Box sx={{ mb: 2, px: 1 }}>
          <Typography variant="h5" fontWeight={800} letterSpacing={0.5}>
            Qora Daftar
          </Typography>
          <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.72)" }}>
            {shopName}
          </Typography>
        </Box>

        <Box
          sx={{
            mb: 2,
            p: 1.5,
            borderRadius: 3,
            bgcolor: "rgba(255,255,255,0.08)",
          }}
        >
          <Chip
            size="small"
            label={isAdmin ? "ADMIN" : isSeller ? "SELLER" : "MIJOZ"}
            sx={{
              fontWeight: 800,
              fontSize: 11,
              mb: 0.8,
              bgcolor: isAdmin ? "secondary.main" : "warning.main",
              color: "white",
            }}
          />
          <Typography fontWeight={700} fontSize={14}>
            {authUser?.name || "Foydalanuvchi"}
          </Typography>
          {authUser?.phone && (
            <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)" }}>
              {authUser.phone}
            </Typography>
          )}
        </Box>

        <Divider sx={{ borderColor: "rgba(255,255,255,0.12)", mb: 2 }} />

        <List disablePadding>
          {menuItems.map((item) => {
            const isActive =
              item.path === "/"
              ? location.pathname === "/" && !location.hash
              : item.path === "/#qarzlar"
                ? location.pathname === "/" && location.hash === "#qarzlar"
                : item.path === "/settings#faoliyat-jurnali"
                  ? location.pathname === "/settings" &&
                    location.hash === "#faoliyat-jurnali"
                  : location.pathname.startsWith(item.path);

            return (
              <ListItemButton
                key={item.path}
                onClick={() => navigate(item.path)}
                sx={{
                borderRadius: 2,
                mb: 0.6,
                px: 1.5,
                py: 1,
                minHeight: 44,
                bgcolor: isActive ? "secondary.main" : "transparent",
                  "&:hover": {
                  bgcolor: isActive ? "secondary.main" : "rgba(255,255,255,0.08)",
                  },
                }}
              >
              <Box sx={{ display: "flex", mr: 1.5, color: "rgba(255,255,255,0.85)" }}>
                {item.icon}
              </Box>
                <ListItemText
                  primary={item.label}
                  slotProps={{
                    primary: {
                      fontWeight: isActive ? 700 : 500,
                      fontSize: 15,
                    },
                  }}
                />
                {item.badge === "count" && (
                  <Chip
                    size="small"
                    label={activeDebtorsCount}
                    sx={{
                      height: 22,
                      fontWeight: 700,
                      bgcolor: "rgba(255,255,255,0.18)",
                      color: "white",
                    }}
                  />
                )}
              </ListItemButton>
            );
          })}
        </List>
      </Box>

      <Box>
        <Button
          fullWidth
          variant="outlined"
          onClick={onSwitchRole}
          sx={{
            textTransform: "none",
            fontWeight: 700,
            borderRadius: 2,
            minHeight: 44,
            color: "#FFFFFF",
            borderColor: "#EF4444",
            bgcolor: "#DC2626",
            "&:hover": {
              bgcolor: "#B91C1C",
              borderColor: "#F87171",
            },
          }}
        >
          Chiqish
        </Button>
      </Box>
    </Box>
  );
}