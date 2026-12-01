import { Navigate, Outlet, useLocation } from "react-router";
import { useUser } from "../store/hooks";

/** The in-app path a guard or the header remembered in the router state, if it is one. */
export function returnPath(state: unknown): string | null {
  if (typeof state !== "object" || state === null || !("from" in state)) return null;
  const { from } = state;
  // Only same-site paths; never "//host" or an absolute URL.
  return typeof from === "string" && /^\/(?!\/)/.test(from) ? from : null;
}

/** Routes for logged-in users. Everyone else is sent to log in and brought back afterwards. */
export function RequireAuth() {
  const user = useUser();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

/**
 * Routes that make no sense when logged in (login, register). A logged-in
 * visitor goes back to where they came from; this is also what moves the user
 * on after a successful login.
 */
export function GuestOnly() {
  const user = useUser();
  const location = useLocation();
  if (user) return <Navigate to={returnPath(location.state) ?? "/"} replace />;
  return <Outlet />;
}
