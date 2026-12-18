import { Component } from "react";
import { Alert, Box, Button, Paper, Typography } from "@mui/material";
import { logError } from "../utils/logger.js";

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    logError(error, {
      area: "react-render",
      componentStack: info.componentStack,
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <Box
        role="alert"
        sx={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          p: 2,
          bgcolor: "background.default",
        }}
      >
        <Paper sx={{ width: "100%", maxWidth: 480, p: { xs: 2, sm: 3 } }}>
          <Typography variant="h5" color="error.main" sx={{ mb: 1 }}>
            Nimadir xato ketdi
          </Typography>
          <Alert severity="error" sx={{ mb: 2 }}>
            Sahifani ko‘rsatishda kutilmagan xatolik yuz berdi.
          </Alert>
          <Button
            variant="contained"
            onClick={() => window.location.reload()}
          >
            Qayta yuklash
          </Button>
        </Paper>
      </Box>
    );
  }
}
