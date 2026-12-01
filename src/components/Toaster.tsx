import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { dismissed } from "../store/notificationsSlice";

/** Long enough to read a sentence; errors stay a little longer. Both can be closed by hand. */
const DURATION = { default: 6000, error: 9000 };

/** Shows the queued toasts one at a time. */
export default function Toaster() {
  const toast = useAppSelector((state) => state.notifications.toasts[0]);
  const dispatch = useAppDispatch();
  if (!toast) return null;

  const close = () => dispatch(dismissed(toast.id));

  return (
    <Snackbar
      key={toast.id}
      open
      autoHideDuration={toast.severity === "error" ? DURATION.error : DURATION.default}
      onClose={(_, reason) => {
        // A click elsewhere on the page must not swallow a message nobody has read yet.
        if (reason !== "clickaway") close();
      }}
      anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
    >
      <Alert severity={toast.severity} variant="filled" onClose={close} sx={{ width: "100%", alignItems: "center" }}>
        {toast.message}
      </Alert>
    </Snackbar>
  );
}
