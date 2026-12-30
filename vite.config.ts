import { defineConfig } from "vite";

// GitHub Pages project sites live under /kennzeichen/. Local builds stay relative
// so the same output also works from a subfolder. Set BASE_PATH to override.
const runtime = globalThis as typeof globalThis & {
  process?: { env?: { BASE_PATH?: string } };
};
const base = runtime.process?.env?.BASE_PATH || "./";

export default defineConfig({
  base,
  server: {
    host: "127.0.0.1",
    port: 5173,
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
});
