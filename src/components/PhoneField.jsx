import { TextField } from "@mui/material";

function formatPlainDigits(rawValue) {
  const digits = String(rawValue || "").replace(/\D/g, "").slice(0, 9);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  if (digits.length <= 7) {
    return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
}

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
  const displayValue = formatPlainDigits(value);

  const handleInputChange = (event) => {
    const raw = event?.target ? event.target.value : String(event || "");
    const formatted = formatPlainDigits(raw);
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
      inputProps={{
        maxLength: 12,
      }}
      {...rest}
    />
  );
}