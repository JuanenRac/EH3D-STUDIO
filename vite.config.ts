// =============================================================================
// EH3D-STUDIO - vite.config.ts
// Copyright (C) 2026 JuanenRac (Electro Hobby 3D) <electrohobby3d@gmail.com>
// GPL-3.0-or-later - see LICENSE
// =============================================================================
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";

// The server reads this file (next to the pages) to tell which version of Studio it is serving.
const studioVersion = () => ({
  name: "eh3d-studio-version",
  generateBundle() {
    const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };
    this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ name: "eh3d-studio", version }) + "\n" });
  },
});

// The notices of the packages the pages are built with travel beside them (tools/third_party_notices.py makes the file).
const thirdPartyNotices = () => ({
  name: "eh3d-studio-notices",
  generateBundle() {
    const source = readFileSync(new URL("./docs/THIRD_PARTY_NOTICES", import.meta.url), "utf8");
    this.emitFile({ type: "asset", fileName: "THIRD_PARTY_NOTICES", source });
  },
});

// While developing, the pages are served by Vite and the API of the server is reached through it (`EH3D_SERVER` names the server).
const server = process.env.EH3D_SERVER ?? "http://127.0.0.1:18200";

// The number of the version shown in the page is the one of package.json, so it cannot fall behind it.
const packageVersion = (JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string }).version;

export default defineConfig({
  define: { __STUDIO_VERSION__: JSON.stringify(packageVersion) },
  plugins: [react(), studioVersion(), thirdPartyNotices()],
  // Vite empties the folder it builds into, and dist/ holds the releases of the repository: the pages are built elsewhere.
  build: { outDir: "build/web", emptyOutDir: true },
  server: {
    host: "127.0.0.1",
    port: 5188,
    strictPort: true,
    proxy: { "/api": { target: server, changeOrigin: true, ws: true } },
  },
  test: {
    environment: "node",
    // how long a test may take is a guard against a hang, not something that is checked: on a loaded computer the pages of the settings take far more than the 5 s of default
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // `npm run test:coverage` measures the code the pages and the services are made of; the tables of the languages, the entry point and the helpers of the tests are left out
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/services/testkit.tsx", "src/main.tsx", "src/examples/**"],
      reporter: ["text", "json-summary"],
      // the floor: what the tests cover today, a little less; a change that leaves more code without a test than this stops the CI
      thresholds: { lines: 61, statements: 61, functions: 53, branches: 59 },
    },
  },
});
