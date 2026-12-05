import { Alert, Snackbar } from "@mui/material";

export interface ToastState {
  message: string;
  severity: "success" | "error" | "info" | "warning";
}

interface Props {
  toast: ToastState | null;
  onClose: () => void;
}

const Toast = ({ toast, onClose }: Props) => (
  <Snackbar open={!!toast} autoHideDuration={5000} onClose={onClose} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
    {toast ? (
      <Alert severity={toast.severity} onClose={onClose} variant="filled" sx={{ width: "100%" }}>
        {toast.message}
      </Alert>
    ) : undefined}
  </Snackbar>
);

export default Toast;
