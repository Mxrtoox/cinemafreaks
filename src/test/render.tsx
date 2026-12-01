import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation } from "react-router";
import type { User } from "../api";
import { AppRoutes } from "../App";
import { parseToken } from "../auth/session";
import { createAppStore } from "../store/store";
import { ColorModeProvider } from "../theme/ColorModeProvider";
import { tokenFor } from "./jwt";

interface RenderOptions {
  /** Where the router starts, e.g. "/movies?q=nolan". */
  route?: string;
  /** Who is logged in; nobody by default. */
  user?: User | null;
}

/** Shows the router's current location, so tests can assert on navigation. */
function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname + location.search}</output>;
}

/** Renders `ui` (by default the whole routed app) with a fresh store, the theme and an in-memory router. */
export function renderApp(ui: ReactElement = <AppRoutes />, { route = "/", user = null }: RenderOptions = {}) {
  const store = createAppStore(user ? parseToken(tokenFor(user)) : null);
  const view = render(
    <Provider store={store}>
      <ColorModeProvider>
        <MemoryRouter initialEntries={[route]}>
          {ui}
          <LocationProbe />
        </MemoryRouter>
      </ColorModeProvider>
    </Provider>,
  );
  return { ...view, store, user: userEvent.setup() };
}
