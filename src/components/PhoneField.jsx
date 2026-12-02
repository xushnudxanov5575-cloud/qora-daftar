import { Box, InputAdornment, TextField, Typography } from "@mui/material";
import { extractUzLocalDigits, formatUzLocalInput } from "../utils/textHelpers";

export default function PhoneField({
  label = "Telefon raqami",
  value = "",
  onChange,
  error = false,
  helperText = "",
  required = false,
  placeholder = "",
  autoFocus = false,
  sx = {},
  ...rest
}) {
  const displayValue = formatUzLocalInput(value);

  const handleInputChange = (event) => {
    const inputValue = event.target.value;
    const formattedLocal = formatUzLocalInput(inputValue);


    onChange?.(formattedLocal);
  };

  return (
    <TextField
      fullWidth
      type="tel"
      label={label}
      required={required}
      value={displayValue}
      onChange={handleInputChange}
      error={error}
      helperText={helperText}
      placeholder={placeholder}
      autoFocus={autoFocus}
      inputMode="numeric"
      autoComplete="tel-national"
      sx={sx}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start" sx={{ userSelect: "none" }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 0.75,
                pr: 1,
                borderRight: "1px solid #d5e0da",
              }}
            >
              <Typography component="span" sx={{ fontSize: "1.15rem", lineHeight: 1 }}>
                🇺🇿
              </Typography>
              <Typography
                component="span"
                sx={{
                  fontWeight: 700,
                  color: "#173c2f",
                  fontSize: "0.95rem",
                  lineHeight: 1,
                }}
              >
                
              </Typography>
            </Box>
          </InputAdornment>
        ),
      }}
      inputProps={{
        maxLength: 12, // "90 123 45 67" -> 9 ta raqam + 3 ta probel
      }}
      {...rest}
    />
  );
}