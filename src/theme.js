import { createTheme } from "@mui/material/styles";

export function createAppTheme(mode = "light") {
  const darkMode = mode === "dark";
  const colors = darkMode
    ? {
        primary: "#173c2f",
        secondary: "#3d8b5e",
        warning: "#b45309",
        error: "#b42318",
        successLight: "#1e3b2b",
        successDark: "#a7e0b7",
        warningLight: "#493014",
        warningDark: "#f7d99a",
        errorLight: "#451f1e",
        errorDark: "#f2aaaa",
        background: "#101a15",
        paper: "#17251d",
        divider: "#2b3f34",
        subtleDivider: "#22352b",
        text: "#e6efe9",
        secondaryText: "#b5c5bb",
        inputBorder: "#52675b",
        neutral: "#22352b",
      }
    : {
        primary: "#173c2f",
        secondary: "#1e5b3d",
        warning: "#b45309",
        error: "#b42318",
        successLight: "#dcf1e4",
        successDark: "#14532d",
        warningLight: "#fdecc8",
        warningDark: "#7a3a05",
        errorLight: "#fde0e0",
        errorDark: "#8a1c1c",
        background: "#f4f7f5",
        paper: "#ffffff",
        divider: "#dce6e0",
        subtleDivider: "#eef3f0",
        text: "#173c2f",
        secondaryText: "#4b5f55",
        inputBorder: "#c5d3cb",
        neutral: "#eef3f0",
      };

  return createTheme({
    palette: {
      mode,
      primary: {
        main: colors.primary,
        contrastText: "#ffffff",
      },
      secondary: {
        main: colors.secondary,
        contrastText: "#ffffff",
      },
      warning: {
        main: colors.warning,
        light: colors.warningLight,
        dark: colors.warningDark,
        contrastText: "#ffffff",
      },
      error: {
        main: colors.error,
        light: colors.errorLight,
        dark: colors.errorDark,
        contrastText: "#ffffff",
      },
      success: {
        main: colors.successDark,
        light: colors.successLight,
        dark: colors.successDark,
        contrastText: colors.successDark,
      },
      info: {
        main: darkMode ? "#afc8b8" : "#173c2f",
        light: colors.neutral,
        dark: colors.text,
        contrastText: colors.text,
      },
      background: {
        default: colors.background,
        paper: colors.paper,
      },
      text: {
        primary: colors.text,
        secondary: colors.secondaryText,
      },
      divider: colors.divider,
      custom: {
        warningBanner: darkMode ? "#493014" : "#fdecc8",
        warningBannerBorder: darkMode ? "#78552b" : "#f0c777",
        warningBannerText: darkMode ? "#f7d99a" : "#5c2d04",
        subtleDivider: colors.subtleDivider,
        inputBorder: colors.inputBorder,
        neutral: colors.neutral,
      },
    },
    breakpoints: {
      values: {
        xs: 0,
        sm: 600,
        md: 900,
        lg: 1200,
        xl: 1536,
      },
    },
    shape: {
      borderRadius: 8,
    },
    typography: {
      fontFamily: '"Inter", Arial, sans-serif',
      fontSize: 14,
      h4: {
        fontSize: 22,
        fontWeight: 800,
        lineHeight: 1.3,
      },
      h5: {
        fontSize: 20,
        fontWeight: 800,
        lineHeight: 1.3,
      },
      h6: {
        fontSize: 18,
        fontWeight: 600,
        lineHeight: 1.35,
      },
      subtitle1: {
        fontSize: 16,
        fontWeight: 600,
      },
      body1: {
        fontSize: 14,
      },
      body2: {
        fontSize: 13,
      },
      caption: {
        fontSize: 12,
      },
      button: {
        fontSize: 14,
        fontWeight: 600,
        textTransform: "none",
      },
      overline: {
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.04em",
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: colors.background,
            color: colors.text,
          },
          "*:focus-visible": {
            outline: `2px solid ${darkMode ? "#75c795" : "#1e5b3d"}`,
            outlineOffset: 2,
          },
          "::selection": {
            backgroundColor: darkMode ? "#315d43" : "#dcf1e4",
          },
        },
      },
      MuiContainer: {
        styleOverrides: {
          root: {
            paddingLeft: 16,
            paddingRight: 16,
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
            border: `1px solid ${colors.divider}`,
            borderRadius: 16,
            boxShadow: "none",
            backgroundImage: "none",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            minHeight: 36,
            borderRadius: 8,
            paddingInline: 14,
            fontWeight: 600,
            textTransform: "none",
            "@media (max-width:899.98px)": {
              minHeight: 44,
            },
          },
          contained: {
            boxShadow: "none",
            "&:hover": {
              boxShadow: "none",
            },
          },
          outlined: {
            borderWidth: 1,
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            minWidth: 40,
            minHeight: 40,
            borderRadius: 8,
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            minHeight: 26,
            borderRadius: 999,
            fontWeight: 600,
          },
          sizeSmall: {
            height: 24,
            fontSize: 12,
          },
          colorSuccess: {
            backgroundColor: colors.successLight,
            color: colors.successDark,
          },
          colorWarning: {
            backgroundColor: colors.warningLight,
            color: colors.warningDark,
          },
          colorError: {
            backgroundColor: colors.errorLight,
            color: colors.errorDark,
          },
          colorInfo: {
            backgroundColor: colors.neutral,
            color: colors.text,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            minHeight: 44,
            borderRadius: 8,
            "& .MuiOutlinedInput-notchedOutline": {
              borderColor: colors.inputBorder,
            },
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: darkMode ? "#91aa9a" : "#4b5f55",
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: darkMode ? "#75c795" : "#1e5b3d",
              borderWidth: 2,
            },
          },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          root: {
            borderBottomColor: colors.subtleDivider,
            padding: "12px 14px",
          },
          head: {
            color: colors.secondaryText,
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.03em",
          },
          body: {
            fontSize: 14,
          },
        },
      },
      MuiTablePagination: {
        styleOverrides: {
          actions: {
            "& .MuiIconButton-root": {
              minWidth: 40,
              minHeight: 40,
            },
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: 12,
          },
          standardWarning: {
            backgroundColor: darkMode ? colors.warningLight : "#fdecc8",
            color: darkMode ? colors.warningDark : "#5c2d04",
            border: `1px solid ${darkMode ? "#78552b" : "#f0c777"}`,
          },
        },
      },
      MuiBottomNavigation: {
        styleOverrides: {
          root: {
            backgroundColor: colors.paper,
            borderTop: `1px solid ${colors.divider}`,
          },
        },
      },
      MuiBottomNavigationAction: {
        styleOverrides: {
          root: {
            minWidth: 0,
            minHeight: 56,
            color: colors.secondaryText,
            "&.Mui-selected": {
              color: darkMode ? "#8bd4a5" : colors.primary,
            },
          },
          label: {
            fontSize: 11,
            "&.Mui-selected": {
              fontSize: 11,
            },
          },
        },
      },
    },
  });
}

export default createAppTheme();
