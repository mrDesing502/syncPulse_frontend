import { expect, test, type Page } from "@playwright/test";
import { EVENT_ID, env, pairGate, scan, statusValue } from "./helpers";

async function login(page: Page, adminKey: string): Promise<void> {
  await page.goto("/supervisor");
  await page.getByLabel("Clave de supervisor").fill(adminKey);
  await page.getByLabel("Evento").fill(EVENT_ID);
  await page.getByRole("button", { name: "Entrar" }).click();
}

test("supervisor: clave incorrecta vuelve al acceso", async ({ page }) => {
  await login(page, "clave-incorrecta");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByRole("form", { name: "Acceso de supervisor" })).toBeVisible();
});

test("supervisor: ve las stats y resuelve un conflicto de la misma entrada en dos puertas", async ({
  page,
  browser,
}) => {
  // Mismo boleto (ya admitido en gate-a en el test 1) escaneado en otra puerta general (gate-b): doble entrada.
  const other = await browser.newContext({ locale: "es" });
  const gate = await other.newPage();
  await pairGate(gate, "gate-b", "Tablet E2E B2");
  await scan(gate, env("E2E_QR_OK"), "Adelante");
  await expect(statusValue(gate, "Pendientes")).toHaveText("0");
  await expect(statusValue(gate, "Último sync")).not.toHaveText("nunca");
  await other.close();

  await login(page, env("E2E_ADMIN_KEY"));
  await expect(page.getByRole("heading", { name: "Conflictos abiertos (1)" })).toBeVisible();

  const kpis = page.getByRole("list", { name: "Dispositivos" });
  await expect(kpis).toBeVisible();
  const indicadores = page.getByLabel("Indicadores");
  // Admitidos: tkt-0001 (gate-a) y tkt-0002 (gate-b); la entrada repetida no suma.
  await expect(indicadores.locator("div").filter({ hasText: /^Admitidos/ })).toContainText("2 /");
  await expect(indicadores.locator("div").filter({ hasText: /^Flagged/ })).not.toContainText("0");
  await expect(page.getByRole("table")).toContainText("gate-a");
  await expect(page.getByRole("table")).toContainText("gate-b");

  const card = page.getByRole("listitem", { name: /^Conflicto tkt-0001/ });
  await expect(card).toContainText("Doble entrada en puertas distintas");
  await card.getByLabel("Nota (opcional)").fill("Revisado en E2E");
  await card.getByRole("button", { name: "Aprobar" }).click();

  await expect(
    page.getByRole("region", { name: /Conflictos abiertos/ }).getByRole("status"),
  ).toContainText("Conflicto de tkt-0001 aprobado");
  await expect(page.getByText("No hay conflictos abiertos.")).toBeVisible();

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page.getByRole("form", { name: "Acceso de supervisor" })).toBeVisible();
});
