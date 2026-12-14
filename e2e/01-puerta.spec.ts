import { expect, test } from "@playwright/test";
import { env, pairGate, scan, statusValue } from "./helpers";

test("puerta: parea, valida QR, detecta duplicado y revocado y sincroniza", async ({ page }) => {
  await pairGate(page, "gate-a", "Tablet E2E A");
  await expect(page.getByText("Tablet E2E A · evt-congreso-2026 · gate-a")).toBeVisible();

  await scan(page, env("E2E_QR_OK"), "Adelante");
  await scan(page, env("E2E_QR_OK"), "Ya escaneado");
  await scan(page, env("E2E_QR_REVOKED"), "Boleto revocado");

  // El servidor es la fuente de verdad: la cola se vacía y se anota el último sync.
  await expect(statusValue(page, "Último sync")).not.toHaveText("nunca");
  await expect(statusValue(page, "Pendientes")).toHaveText("0");
  await expect(statusValue(page, "Red")).toHaveText("en línea");
});
