import { configureStore, type ThunkAction, type UnknownAction } from "@reduxjs/toolkit";
import { bindSession } from "../api";
import { loadSession, storeToken, type Session } from "../auth/session";
import authReducer, { sessionExpired, sessionStarted } from "./authSlice";
import notificationsReducer from "./notificationsSlice";

/**
 * Builds a store whose auth state starts from `session` (by default the one of
 * the stored token) and keeps the stored token in step with it afterwards.
 */
export function createAppStore(session: Session | null = loadSession()) {
  const store = configureStore({
    reducer: {
      auth: authReducer,
      notifications: notificationsReducer,
    },
  });
  if (session) store.dispatch(sessionStarted(session));

  let persisted = session?.token ?? null;
  store.subscribe(() => {
    const token = store.getState().auth.session?.token ?? null;
    if (token !== persisted) {
      persisted = token;
      storeToken(token);
    }
  });

  return store;
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
export type AppThunk<Result = void> = ThunkAction<Result, RootState, unknown, UnknownAction>;

/** Makes the API client send this store's token and end its session on a 401. */
export function connectApi(store: AppStore): void {
  bindSession({
    getToken: () => store.getState().auth.session?.token ?? null,
    onUnauthorized: (token) => {
      // A late 401 for a token that has since been replaced must not log out the new session.
      if (store.getState().auth.session?.token === token) store.dispatch(sessionExpired());
    },
  });
}

export const store = createAppStore();
connectApi(store);
