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

const adminMenuItems = [
  { label: "Bosh sahifa", path: "/", badge: null },
  { label: "Qarzdorlar", path: "/customers", badge: "count" },
  { label: "Profillar", path: "/profiles", badge: null },
  { label: "Statistika", path: "/analytics", badge: null },
  { label: "Sozlamalar", path: "/settings", badge: null },
];

const customerMenuItems = [
  { label: "Mening kabinetim", path: "/portal", badge: null },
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
  const menuItems = isAdmin ? adminMenuItems : customerMenuItems;

  const activeDebtorsCount = customers.filter(
    (c) => Number(c.debt || 0) > 0
  ).length;

  return (
    <Box
      sx={{
        width: "100%",
        height: "100%",
        minHeight: "100vh",
        bgcolor: "#173c2f",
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
            {shopName}
          </Typography>
          <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.72)" }}>
            {isAdmin ? "Admin boshqaruv paneli" : "Mijoz shaxsiy kabineti"}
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
            label={isAdmin ? "ADMIN" : "MIJOZ"}
            sx={{
              fontWeight: 800,
              fontSize: 11,
              mb: 0.8,
              bgcolor: isAdmin ? "#2f7255" : "#d97706",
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
                ? location.pathname === "/"
                : location.pathname.startsWith(item.path);

            return (
              <ListItemButton
                key={item.path}
                onClick={() => navigate(item.path)}
                sx={{
                  borderRadius: 2.5,
                  mb: 0.8,
                  px: 2,
                  py: 1.2,
                  bgcolor: isActive ? "#2f7255" : "transparent",
                  "&:hover": {
                    bgcolor: isActive ? "#2f7255" : "rgba(255,255,255,0.08)",
                  },
                }}
              >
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
            borderRadius: 2.5,
            py: 1,
            color: "white",
            borderColor: "rgba(255,255,255,0.28)",
            "&:hover": {
              bgcolor: "rgba(255,255,255,0.1)",
              borderColor: "white",
            },
          }}
        >
          Profil / Rolni almashtirish
        </Button>
      </Box>
    </Box>
  );
}