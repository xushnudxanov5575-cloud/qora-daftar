import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  Button,
  Chip,
  Drawer,
  Toolbar,
  Typography,
} from "@mui/material";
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
  children,
}) {
  const { isSmallScreen } = useMediaScreen();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = authUser?.role === "admin";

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
                  bgcolor: "secondary.main",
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
