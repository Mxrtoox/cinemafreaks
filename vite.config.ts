import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3010,
    strictPort: true
  },
  preview: {
    port: 3010,
    strictPort: true
  },
  build: {
    // Same output directory Create React App used.
    outDir: "build"
  },
  test: {
    environment: "jsdom",
    // The API server workspace has its own test runner.
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: "./src/setupTests.ts"
  }
});
