import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { api, ApiError, type Credentials, type Registration, type User } from "../api";
import { parseToken, type Session } from "../auth/session";
import type { AppThunk } from "./store";

export interface AuthState {
  /** The single source of truth for "who is logged in"; null when nobody is. */
  session: Session | null;
}

const initialState: AuthState = { session: null };

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /** A session began: restored from storage, logged in or registered. */
    sessionStarted(state, action: PayloadAction<Session>) {
      state.session = action.payload;
    },
    /** The user chose to log out. */
    loggedOut(state) {
      state.session = null;
    },
    /** The token ran out or the server rejected it. */
    sessionExpired(state) {
      state.session = null;
    },
  },
});

export const { sessionStarted, loggedOut, sessionExpired } = authSlice.actions;
export default authSlice.reducer;

const startSession =
  (token: string): AppThunk<User> =>
  (dispatch) => {
    const session = parseToken(token);
    if (!session) throw new ApiError(0, "The server sent a session the app cannot use. Please try again.");
    dispatch(sessionStarted(session));
    return session.user;
  };

/** Rejects with an `ApiError` (401 for wrong credentials). */
export const login =
  (credentials: Credentials): AppThunk<Promise<User>> =>
  async (dispatch) =>
    dispatch(startSession(await api.login(credentials)));

/** Creates the account and logs it in. Rejects with an `ApiError` (409 when the username is taken). */
export const register =
  (registration: Registration): AppThunk<Promise<User>> =>
  async (dispatch) =>
    dispatch(startSession(await api.register(registration)));
