import { createSlice, nanoid, type PayloadAction } from "@reduxjs/toolkit";
import { sessionExpired } from "./authSlice";

export type Severity = "success" | "info" | "warning" | "error";

export interface Toast {
  id: string;
  message: string;
  severity: Severity;
}

export interface NotificationsState {
  /** Shown one at a time, oldest first. */
  toasts: Toast[];
}

const SESSION_EXPIRED_ID = "session-expired";
const initialState: NotificationsState = { toasts: [] };

const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    notify: {
      reducer(state, action: PayloadAction<Toast>) {
        state.toasts.push(action.payload);
      },
      prepare(message: string, severity: Severity = "info") {
        return { payload: { id: nanoid(), message, severity } };
      },
    },
    dismissed(state, action: PayloadAction<string>) {
      state.toasts = state.toasts.filter((toast) => toast.id !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(sessionExpired, (state) => {
      // Several requests can fail at once; say it once.
      if (state.toasts.some((toast) => toast.id === SESSION_EXPIRED_ID)) return;
      state.toasts.push({
        id: SESSION_EXPIRED_ID,
        message: "Your session has expired. Please log in again.",
        severity: "warning",
      });
    });
  },
});

export const { notify, dismissed } = notificationsSlice.actions;
export default notificationsSlice.reducer;
