import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { api } from "./api";
import { renderApp } from "./test/render";

vi.mock("./api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api")>()),
  api: { listMovies: vi.fn() },
}));

test("renders the shell with the landing page", async () => {
  vi.mocked(api.listMovies).mockResolvedValue([]);
  renderApp();

  expect(screen.getByRole("link", { name: "Cinema Freaks, home" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "Films worth staying up for." })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  expect(screen.getByText(/All rights reserved/)).toBeInTheDocument();
  expect(await screen.findByText(/The catalogue is empty for now/)).toBeInTheDocument();
});
