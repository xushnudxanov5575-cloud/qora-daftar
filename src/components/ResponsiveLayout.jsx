import { useState } from "react";
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  Toolbar,
  Typography,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import useMediaScreen from "../hooks/useMediaScreen";

const DRAWER_WIDTH = 260;

export default function ResponsiveLayout({
  title = "Qora Daftar",
  sidebarContent,
  topRightAction,
  children,
}) {
  const { isSmallScreen } = useMediaScreen();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleToggleDrawer = () => {
    setMobileOpen((prev) => !prev);
  };

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        bgcolor: "#f4f7f5",
        overflowX: "hidden",
      }}
    >
      {isSmallScreen && (
        <AppBar
          position="fixed"
          elevation={0}
          sx={{
            bgcolor: "#173c2f",
            color: "#ffffff",
            borderBottom: "1px solid rgba(255,255,255,0.12)",
          }}
        >
          <Toolbar sx={{ minHeight: 56, px: 2 }}>
            <IconButton
              color="inherit"
              edge="start"
              onClick={handleToggleDrawer}
              aria-label="Menyuni ochish"
              sx={{ mr: 1.5 }}
            >
              <MenuIcon />
            </IconButton>

            <Typography
              variant="subtitle1"
              noWrap
              sx={{ fontWeight: 800, flexGrow: 1, fontSize: "1rem" }}
            >
              {title}
            </Typography>

            {topRightAction}
          </Toolbar>
        </AppBar>
      )}

      {/* Mobil / Planshet uchun suriluvchi menyu */}
      {isSmallScreen ? (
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
              border: "none",
            },
          }}
        >
          <Box
            sx={{ height: "100%" }}
            onClick={() => setMobileOpen(false)}
          >
            {sidebarContent}
          </Box>
        </Drawer>
      ) : (
        /* Katta ekran uchun doimiy yon menyu */
        <Box
          component="aside"
          sx={{
            width: DRAWER_WIDTH,
            flexShrink: 0,
          }}
        >
          <Box
            sx={{
              position: "fixed",
              top: 0,
              left: 0,
              width: DRAWER_WIDTH,
              height: "100vh",
              overflowY: "auto",
            }}
          >
            {sidebarContent}
          </Box>
        </Box>
      )}

      {/* Asosiy kontent maydoni */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: isSmallScreen ? "100%" : `calc(100% - ${DRAWER_WIDTH}px)`,
          minWidth: 0,
          pt: isSmallScreen ? "68px" : 3,
          px: { xs: 1.5, sm: 2.5, md: 3.5 },
          pb: { xs: 3, md: 4 },
        }}
      >
        {children}
      </Box>
    </Box>
  );
}