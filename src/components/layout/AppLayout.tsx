import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import { Suspense, useEffect } from "react";
import { Outlet, useLocation } from "react-router";
import { useSessionExpiry } from "../../hooks/useSessionExpiry";
import PageLoader from "../PageLoader";
import Toaster from "../Toaster";
import Footer from "./Footer";
import Header from "./Header";

/** The frame around every page: skip link, header, main landmark, footer and toasts. */
export default function AppLayout() {
  const { pathname } = useLocation();
  useSessionExpiry();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <Box
        component="a"
        href="#main"
        sx={{
          position: "fixed",
          top: 8,
          left: 8,
          zIndex: "tooltip",
          px: 2,
          py: 1,
          borderRadius: 1,
          bgcolor: "primary.main",
          color: "primary.contrastText",
          fontWeight: 700,
          textDecoration: "none",
          transform: "translateY(-200%)",
          "&:focus": { transform: "none" },
        }}
      >
        Skip to content
      </Box>
      <Header />
      <Container component="main" id="main" tabIndex={-1} maxWidth="lg" sx={{ flexGrow: 1, py: { xs: 3, md: 5 }, outline: "none" }}>
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </Container>
      <Footer />
      <Toaster />
    </>
  );
}
