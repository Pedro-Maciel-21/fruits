import { defineConfig, devices } from "@playwright/test";

// Em máquina normal: rode `npx playwright install chromium` e pronto.
// CHROMIUM_PATH só é usado em ambientes sem o navegador do Playwright.
const exe = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "**/*.spec.ts",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    ["html", { outputFolder: "docs/testes/relatorio-e2e", open: "never" }],
    ["junit", { outputFile: "docs/testes/e2e-junit.xml" }],
  ],
  outputDir: "docs/testes/e2e-artefatos",
  use: {
    baseURL: "http://localhost:3100",
    screenshot: "only-on-failure",
    launchOptions: exe
      ? { executablePath: exe, args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"] }
      : {},
  },
  projects: [{ name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node tests/e2e/mock-supabase.mjs",
      url: "http://127.0.0.1:54321/__health",
      reuseExistingServer: true,
    },
    {
      // precisa de `npm run build` antes (o script test:e2e já faz isso)
      command: "npx next start -p 3100",
      url: "http://localhost:3100/loja",
      timeout: 60_000,
      reuseExistingServer: false,
      env: {
        SUPABASE_URL: "http://127.0.0.1:54321",
        SUPABASE_PUBLISHABLE_KEY: "sb_publishable_mock",
      },
    },
  ],
});
