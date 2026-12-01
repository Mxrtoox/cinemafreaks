import { useEffect } from "react";
import { sessionExpired } from "../store/authSlice";
import { useAppDispatch, useAppSelector } from "../store/hooks";

/** setTimeout cannot wait longer than this (about 24.8 days). */
const MAX_TIMEOUT = 2 ** 31 - 1;

/** Ends the session at the moment its token expires, instead of at the next failed request. */
export function useSessionExpiry(): void {
  const expiresAt = useAppSelector((state) => state.auth.session?.expiresAt);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (expiresAt === undefined) return;
    const timer = window.setTimeout(
      () => dispatch(sessionExpired()),
      Math.min(Math.max(expiresAt - Date.now(), 0), MAX_TIMEOUT),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt, dispatch]);
}
