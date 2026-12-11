import { TextField } from "@mui/material";
import { formatUzLocalInput } from "../utils/textHelpers";

export default function PhoneField({
  label = "Telefon raqami",
  value = "",
  onChange,
  error = false,
  helperText = "",
  required = false,
  placeholder = "90 123 45 67",
  autoFocus = false,
  sx = {},
  ...rest
}) {
  const displayValue = formatUzLocalInput(value);

  const handleInputChange = (event) => {
    const raw = event?.target ? event.target.value : String(event || "");
    const formatted = formatUzLocalInput(raw);
    onChange?.(formatted);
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
      slotProps={{
        htmlInput: {
          maxLength: 20,
        },
      }}
      {...rest}
    />
  );
}