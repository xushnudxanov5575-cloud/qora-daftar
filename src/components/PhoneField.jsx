import { TextField, InputAdornment, Typography, Box } from "@mui/material";
import {
  formatUzLocalInput,
  formatUzPhoneInput,
} from "../utils/textHelpers";

export default function PhoneField({
  label = "Telefon raqami",
  value = "",
  onChange,
  required = false,
  error = false,
  sx = {},
  autoFocus = false,
}) {
  const localDisplayValue = formatUzLocalInput(value);

  return (
    <TextField
      fullWidth
      type="tel"
      label={label}
      required={required}
      autoFocus={autoFocus}
      value={localDisplayValue}
      placeholder="90 123 45 67"
      error={Boolean(error)}
      onChange={(e) => {
        const localFormatted = formatUzLocalInput(e.target.value);
        onChange(localFormatted ? formatUzPhoneInput(localFormatted) : "");
      }}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.8,
                pr: 1,
                borderRight: "1px solid #d5dfda",
              }}
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>🇺🇿</span>
              <Typography
                fontWeight={700}
                color="#173c2f"
                sx={{ fontSize: 15, userSelect: "none" }}
              >
                +998
              </Typography>
            </Box>
          </InputAdornment>
        ),
      }}
      sx={sx}
    />
  );
}