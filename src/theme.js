import { createTheme } from "@mui/material/styles";

const theme = createTheme({
  breakpoints: {
    values: {
      xs: 0,
      sm: 600,
      md: 900,
      lg: 1200,
      xl: 1536,
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Arial", sans-serif',
    h4: {
      fontSize: "1.75rem",
      "@media (max-width:599.98px)": {
        fontSize: "1.35rem",
      },
    },
    h5: {
      fontSize: "1.35rem",
      "@media (max-width:599.98px)": {
        fontSize: "1.1rem",
      },
    },
    h6: {
      fontSize: "1.1rem",
      "@media (max-width:599.98px)": {
        fontSize: "0.98rem",
      },
    },
  },
  components: {
    MuiContainer: {
      styleOverrides: {
        root: {
          paddingLeft: 12,
          paddingRight: 12,
          "@media (min-width:600px)": {
            paddingLeft: 24,
            paddingRight: 24,
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          minWidth: 0,
        },
      },
    },
  },
});

export default theme;