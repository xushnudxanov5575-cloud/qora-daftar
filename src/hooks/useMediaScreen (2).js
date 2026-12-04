import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";

export default function useMediaScreen() {
  const theme = useTheme();

  const isMobile = useMediaQuery(theme.breakpoints.down("sm")); // < 600px (telefon)
  const isTablet = useMediaQuery(theme.breakpoints.between("sm", "md")); // 600px - 900px
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("md")); // < 900px (telefon + planshet)
  const isDesktop = useMediaQuery(theme.breakpoints.up("md")); // >= 900px
  const isLargeDesktop = useMediaQuery(theme.breakpoints.up("lg")); // >= 1200px

  return {
    isMobile,
    isTablet,
    isSmallScreen,
    isDesktop,
    isLargeDesktop,
  };
}