import { defineConfig, devices } from "@playwright/test";

const BACKEND_DIR = process.env["E2E_BACKEND_DIR"] ?? "../syncpulse";
const FRONT_PORT = 4173;

// El .env del backend no trae ADMIN_KEY: el backend que arranca Playwright la recibe de aquí.
// Es una clave solo de pruebas locales (se puede sobrescribir con E2E_ADMIN_KEY). Si ya hay un
// backend en :3000 se reutiliza tal cual y debe tener esa misma ADMIN_KEY.
process.env["E2E_ADMIN_KEY"] ??= "e2e-admin-key-solo-local";

/**
 * E2E contra el backend y la BD reales (Postgres en Docker `syncpulse-db`).
 * El globalSetup VACÍA la BD de syncpulse y la vuelve a sembrar: no lo apuntes a datos que quieras conservar.
 */
export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  // Un solo worker: todos los tests comparten la misma BD y el mismo evento.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${FRONT_PORT}`,
    trace: "retain-on-failure",
    locale: "es",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm run dev",
      cwd: BACKEND_DIR,
      env: { ADMIN_KEY: process.env["E2E_ADMIN_KEY"] },
      url: "http://localhost:3000/health",
      reuseExistingServer: !process.env["CI"],
      timeout: 60_000,
    },
    {
      // build + preview: prueba lo que se despliega (incluido el service worker).
      command: `npm run build && npm run preview -- --port ${FRONT_PORT} --strictPort`,
      url: `http://localhost:${FRONT_PORT}`,
      reuseExistingServer: !process.env["CI"],
      timeout: 120_000,
    },
  ],
});
