import { expect, test } from "@playwright/test";
import { env, pairGate, scan, statusValue } from "./helpers";

test("puerta offline: escanea sin red, deja pendiente y sincroniza al volver", async ({
  page,
  context,
}) => {
  await pairGate(page, "gate-b", "Tablet E2E B");
  await expect(statusValue(page, "Red")).toHaveText("en línea");

  await context.setOffline(true);
  await expect(statusValue(page, "Red")).toHaveText("sin red");

  await scan(page, env("E2E_QR_OK2"), "Adelante");
  await expect(statusValue(page, "Pendientes")).toHaveText("1");

  await context.setOffline(false);
  await expect(statusValue(page, "Red")).toHaveText("en línea");
  await expect(statusValue(page, "Pendientes")).toHaveText("0");
  await expect(statusValue(page, "Último sync")).not.toHaveText("nunca");
});
