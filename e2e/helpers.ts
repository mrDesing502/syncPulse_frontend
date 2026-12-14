import { expect, type Page } from "@playwright/test";

export const EVENT_ID = "evt-congreso-2026";

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable ${name} (la define e2e/global-setup.ts)`);
  return v;
}

/** Parea la página con una puerta del seed y espera a tener el manifiesto. */
export async function pairGate(page: Page, gateId: string, name: string): Promise<void> {
  await page.goto("/puerta");
  await page.getByLabel("Clave de pareo").fill(env("E2E_PAIRING_KEY"));
  await page.getByLabel("Evento").fill(EVENT_ID);
  await page.getByLabel("Puerta").fill(gateId);
  await page.getByLabel("Nombre del dispositivo").fill(name);
  await page.getByRole("button", { name: "Parear" }).click();
  await expect(page.getByRole("region", { name: "Estado de la puerta" })).toBeVisible();
  // Con manifiesto el campo de QR se habilita; sin él, el aviso «Falta el manifiesto» seguiría visible.
  await expect(page.getByLabel("Pegar QR")).toBeEnabled();
  await expect(page.getByText("Falta el manifiesto")).toBeHidden();
}

/** Pega un QR y devuelve el título del resultado a pantalla completa (lo cierra después). */
export async function scan(page: Page, qr: string, title: string): Promise<void> {
  await page.getByLabel("Pegar QR").fill(qr);
  await page.getByRole("button", { name: "Validar" }).click();
  const overlay = page.getByRole("alert").filter({ hasText: title });
  await expect(overlay).toBeVisible();
  await page.getByRole("button", { name: /Toca para seguir/ }).click();
  await expect(overlay).toBeHidden();
}

/** Valor de un indicador `dt/dd` de la barra de estado de la puerta. */
export function statusValue(page: Page, label: string) {
  return page
    .getByRole("region", { name: "Estado de la puerta" })
    .locator("div")
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator("dd");
}
