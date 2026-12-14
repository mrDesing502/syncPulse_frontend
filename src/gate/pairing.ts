import { ApiError, apiFetch } from "../api/client";
import { PairRequestSchema, PairResponseSchema, formatHlc } from "../shared";
import { DEVICE_KEY, type DeviceRow, type GateDb } from "./db";

export interface PairInput {
  /** Base de la API; vacía = mismo origen (proxy de Vite o `VITE_API_URL`). */
  baseUrl: string;
  pairingKey: string;
  eventId: string;
  gateId: string;
  name: string;
}

/** Quita espacios y barras finales; exige http(s) si no está vacía. */
export function normalizeBaseUrl(raw: string): string {
  const value = raw.trim().replace(/\/+$/, "");
  if (value === "") return "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new PairError("bad_url");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new PairError("bad_url");
  return value;
}

export type PairErrorCode =
  | "bad_url"
  | "invalid_input"
  | "invalid_pairing_key"
  | "gate_not_found"
  | "event_not_found"
  | "pairing_disabled"
  | "too_many_attempts"
  | "network_error"
  | "unknown";

export class PairError extends Error {
  constructor(readonly code: PairErrorCode) {
    super(code);
    this.name = "PairError";
  }
}

const KNOWN: readonly string[] = [
  "invalid_pairing_key",
  "gate_not_found",
  "event_not_found",
  "pairing_disabled",
  "too_many_attempts",
  "network_error",
];

export const PAIR_ERROR_TEXT: Record<PairErrorCode, string> = {
  bad_url: "La URL base no es válida (usa http:// o https://, o déjala vacía).",
  invalid_input: "Revisa los campos: hay alguno vacío o demasiado largo.",
  invalid_pairing_key: "Clave de pareo incorrecta.",
  gate_not_found: "Esa puerta no existe en el evento.",
  event_not_found: "El evento no existe.",
  pairing_disabled: "El servidor no tiene el pareo habilitado.",
  too_many_attempts: "Demasiados intentos fallidos. Espera unos minutos.",
  network_error: "Sin conexión con el servidor.",
  unknown: "No se pudo parear el dispositivo.",
};

/** Parea el dispositivo y guarda el token solo en IndexedDB. No descarga el manifiesto. */
export async function pairDevice(db: GateDb, input: PairInput): Promise<DeviceRow> {
  const baseUrl = normalizeBaseUrl(input.baseUrl);
  const body = PairRequestSchema.safeParse({
    pairingKey: input.pairingKey,
    eventId: input.eventId.trim(),
    gateId: input.gateId.trim(),
    name: input.name.trim(),
  });
  if (!body.success) throw new PairError("invalid_input");

  let data;
  try {
    ({ data } = await apiFetch(
      "/api/v1/devices/pair",
      { schema: PairResponseSchema, method: "POST", body: body.data },
      baseUrl,
    ));
  } catch (err) {
    if (err instanceof ApiError) {
      throw new PairError(KNOWN.includes(err.code) ? (err.code as PairErrorCode) : "unknown");
    }
    throw err;
  }
  if (data.gateId === null) throw new PairError("unknown");

  const device: DeviceRow = {
    id: DEVICE_KEY,
    deviceId: data.deviceId,
    eventId: data.eventId,
    gateId: data.gateId,
    name: body.data.name,
    baseUrl,
    token: data.token,
    publicKey: null,
    policy: null,
    gate: null,
    cursor: null,
    manifestAt: null,
    hlc: formatHlc({ wallMs: 0, counter: 0, nodeId: data.deviceId }),
    revoked: false,
    lastSyncAt: null,
    lastError: null,
  };
  await db.transaction("rw", [db.device, db.tickets, db.scans, db.batches], async () => {
    await Promise.all([db.tickets.clear(), db.scans.clear(), db.batches.clear()]);
    await db.device.put(device);
  });
  return device;
}

/** Desparear: borra token, manifiesto, escaneos y lotes. */
export function unpairDevice(db: GateDb): Promise<void> {
  return db.wipe();
}
