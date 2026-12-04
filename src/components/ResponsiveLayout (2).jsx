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

  const closeDrawer = () => setMobileOpen(false);
  const toggleDrawer = () => setMobileOpen((open) => !open);

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        width: "100%",
        bgcolor: "#f4f7f5",
        overflowX: "clip",
      }}
    >
      {isSmallScreen ? (
        <>
          <AppBar
            position="fixed"
            elevation={0}
            sx={{
              zIndex: (theme) => theme.zIndex.drawer + 1,
              bgcolor: "#173c2f",
              color: "#fff",
              borderBottom: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            <Toolbar sx={{ minHeight: { xs: 56, sm: 64 }, px: { xs: 1.5, sm: 2 } }}>
              <IconButton
                color="inherit"
                edge="start"
                onClick={toggleDrawer}
                aria-label={mobileOpen ? "Menyuni yopish" : "Menyuni ochish"}
                aria-expanded={mobileOpen}
                sx={{ mr: 1 }}
              >
                <MenuIcon />
              </IconButton>

              <Typography
                variant="subtitle1"
                noWrap
                sx={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: "1rem" }}
              >
                {title}
              </Typography>
              {topRightAction}
            </Toolbar>
          </AppBar>

          <Drawer
            variant="temporary"
            open={mobileOpen}
            onClose={closeDrawer}
            ModalProps={{ keepMounted: true }}
            sx={{
              "& .MuiDrawer-paper": {
                width: DRAWER_WIDTH,
                maxWidth: "86vw",
                boxSizing: "border-box",
                border: 0,
                overflowX: "hidden",
              },
            }}
          >
            <Box sx={{ minHeight: "100%", display: "flex" }} onClick={closeDrawer}>
              {sidebarContent}
            </Box>
          </Drawer>
        </>
      ) : (
        <Box
          component="aside"
          sx={{
            width: DRAWER_WIDTH,
            flex: `0 0 ${DRAWER_WIDTH}px`,
            minHeight: "100vh",
          }}
        >
          <Box
            sx={{
              position: "fixed",
              inset: "0 auto 0 0",
              width: DRAWER_WIDTH,
              height: "100dvh",
              overflowY: "auto",
              overflowX: "hidden",
            }}
          >
            {sidebarContent}
          </Box>
        </Box>
      )}

      <Box
        component="main"
        sx={{
          flex: "1 1 auto",
          width: isSmallScreen ? "100%" : `calc(100% - ${DRAWER_WIDTH}px)`,
          minWidth: 0,
          maxWidth: "100%",
          pt: isSmallScreen ? { xs: "72px", sm: "80px" } : 3,
          px: { xs: 1.5, sm: 2.5, md: 3.5 },
          pb: { xs: 3, md: 4 },
          overflowX: "clip",
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
