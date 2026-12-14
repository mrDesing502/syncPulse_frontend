import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

interface PostmanEnv {
  values: { key: string; value: string }[];
}

/**
 * Deja la BD de syncpulse como recién sembrada y publica en `process.env` lo que usan los tests:
 * E2E_QR_OK / E2E_QR_OK2 / E2E_QR_REVOKED, E2E_PAIRING_KEY (E2E_ADMIN_KEY la fija playwright.config.ts).
 * Las claves se leen del entorno de Postman que genera el backend (ignorado por git) y nunca se imprimen.
 */
export default function globalSetup(): void {
  const backend = path.resolve(process.env["E2E_BACKEND_DIR"] ?? "../syncpulse");
  const container = process.env["E2E_DB_CONTAINER"] ?? "syncpulse-db";

  // `db:seed` no reinicia nada (onConflictDoNothing): hay que vaciar la BD antes. CASCADE desde
  // `events` arrastra gates, devices, tickets, scans, checkins, conflicts e idempotency_keys.
  execFileSync(
    "docker",
    [
      "exec",
      container,
      "psql",
      "-U",
      "syncpulse",
      "-d",
      "syncpulse",
      "-v",
      "ON_ERROR_STOP=1",
    ].concat(["-c", "TRUNCATE TABLE events RESTART IDENTITY CASCADE"]),
    { stdio: "pipe" },
  );
  // Siembra y escribe postman/SyncPulse.local.postman_environment.json con los QR válidos.
  execFileSync("npm", ["run", "postman:env"], { cwd: backend, stdio: "pipe" });

  const file = path.join(backend, "postman", "SyncPulse.local.postman_environment.json");
  const env = JSON.parse(readFileSync(file, "utf8")) as PostmanEnv;
  const get = (key: string): string => {
    const v = env.values.find((x) => x.key === key)?.value;
    if (!v) throw new Error(`Falta ${key} en el entorno de Postman generado`);
    return v;
  };

  process.env["E2E_QR_OK"] = get("qr1");
  process.env["E2E_QR_OK2"] = get("qr2");
  process.env["E2E_QR_REVOKED"] = get("qrRevoked");
  process.env["E2E_PAIRING_KEY"] = process.env["E2E_PAIRING_KEY"] ?? get("pairingKey");
}
