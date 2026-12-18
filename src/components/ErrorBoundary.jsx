import { Component } from "react";
import {
  Alert,
  Box,
  Button,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { logError } from "../utils/logger.js";

export default class ErrorBoundary extends Component {
  state = {
    hasError: false,
    error: null,
    componentStack: "",
  };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    this.setState({
      error,
      componentStack: info.componentStack || "",
    });
    logError(error, {
      area: "react-render",
      componentStack: info.componentStack,
    });
    console.error(
      "[React ErrorBoundary]",
      error,
      info.componentStack || ""
    );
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
        <Paper sx={{ width: "100%", maxWidth: 640, p: { xs: 2, sm: 3 } }}>
          <Typography variant="h5" color="error.main" sx={{ mb: 1 }}>
            Nimadir xato ketdi
          </Typography>
          <Alert severity="error" sx={{ mb: 2 }}>
            Sahifani ko‘rsatishda kutilmagan xatolik yuz berdi.
          </Alert>
          {import.meta.env.DEV && this.state.error && (
            <Stack spacing={1.5} sx={{ mb: 2 }}>
              <Alert severity="error" sx={{ wordBreak: "break-word" }}>
                <Typography component="div" fontWeight={800}>
                  {this.state.error.name || "Error"}
                </Typography>
                <Typography component="div" variant="body2">
                  {this.state.error.message || String(this.state.error)}
                </Typography>
              </Alert>
              {this.state.componentStack && (
                <Paper
                  variant="outlined"
                  component="pre"
                  sx={{
                    m: 0,
                    p: 1.5,
                    maxHeight: 240,
                    overflow: "auto",
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                    fontSize: 12,
                  }}
                >
                  {this.state.componentStack}
                </Paper>
              )}
            </Stack>
          )}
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
