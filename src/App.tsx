import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import AppLayout from "./components/layout/AppLayout";
import { GuestOnly, RequireAuth } from "./components/RouteGuards";
import HomePage from "./pages/HomePage";
import NotFoundPage from "./pages/NotFoundPage";
import { ColorModeProvider } from "./theme/ColorModeProvider";

// Each page is its own chunk; the landing page and the 404 ship with the shell.
const MoviesPage = lazy(() => import("./pages/MoviesPage"));
const MovieDetailsPage = lazy(() => import("./pages/MovieDetailsPage"));
const WatchlistPage = lazy(() => import("./pages/WatchlistPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const RegisterPage = lazy(() => import("./pages/RegisterPage"));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="movies" element={<MoviesPage />} />
        <Route path="movies/:id" element={<MovieDetailsPage />} />
        <Route element={<RequireAuth />}>
          <Route path="watchlist" element={<WatchlistPage />} />
        </Route>
        <Route element={<GuestOnly />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ColorModeProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ColorModeProvider>
  );
}
