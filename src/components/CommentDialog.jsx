import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from "@mui/material";

export default function CommentDialog({ open, debt, onClose, onSubmit }) {
  const [note, setNote] = useState(debt?.customerAcknowledgement?.note || "");

  const submit = (status) => {
    onSubmit(status === "confirmed", note, status);
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle fontWeight={800}>Qarz bo‘yicha javob</DialogTitle>
      <DialogContent>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {debt?.title || "Qarz"} ma’lumotini ko‘rib chiqing va tasdiqlang yoki izoh qoldiring.
        </Typography>
        <TextField
          fullWidth
          multiline
          minRows={2}
          label="Izoh (ixtiyoriy)"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          autoComplete="off"
        />
      </DialogContent>
      <DialogActions sx={{ p: 2, flexWrap: "wrap" }}>
        <Button onClick={onClose}>Bekor qilish</Button>
        <Button
          variant="outlined"
          disabled={!note.trim()}
          onClick={() => submit("comment")}
        >
          Izoh yuborish
        </Button>
        <Button
          variant="outlined"
          color="error"
          onClick={() => submit("rejected")}
        >
          Rad etish
        </Button>
        <Button
          variant="contained"
          onClick={() => submit("confirmed")}
          color="secondary"
        >
          Tasdiqlayman / Ko‘rdim
        </Button>
      </DialogActions>
    </Dialog>
  );
}
