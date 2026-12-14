import { ApiError, apiFetch } from "../api/client";
import { ManifestSchema } from "../shared";
import { DEVICE_KEY, type GateDb } from "./db";

export type ManifestOutcome =
  | { kind: "ok"; changed: number }
  | { kind: "no_device" }
  | { kind: "revoked" }
  | { kind: "error"; error: ApiError };

/** Intervalo de refresco del manifiesto con la app abierta. */
export const MANIFEST_INTERVAL_MS = 60_000;

/**
 * Descarga incremental del manifiesto (`since=cursor`) y aplica altas/revocaciones.
 * 401 marca el dispositivo como revocado.
 */
export async function refreshManifest(db: GateDb, signal?: AbortSignal): Promise<ManifestOutcome> {
  const device = await db.getDevice();
  if (!device) return { kind: "no_device" };
  if (device.revoked) return { kind: "revoked" };

  const query = device.cursor === null ? "" : `?since=${encodeURIComponent(device.cursor)}`;
  try {
    const { data } = await apiFetch(
      `/api/v1/events/${encodeURIComponent(device.eventId)}/manifest${query}`,
      { schema: ManifestSchema, token: device.token, ...(signal ? { signal } : {}) },
      device.baseUrl,
    );
    await db.transaction("rw", [db.device, db.tickets], async () => {
      // Desparear durante la descarga: no resucitar datos.
      const current = await db.getDevice();
      if (current?.deviceId !== device.deviceId) return;
      await db.tickets.bulkPut(data.tickets);
      await db.device.update(DEVICE_KEY, {
        publicKey: data.publicKey,
        policy: data.policy,
        gate: data.gate,
        cursor: data.nextCursor,
        manifestAt: new Date().toISOString(),
        lastError: null,
      });
    });
    return { kind: "ok", changed: data.tickets.length };
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    if (err.status === 401) {
      await db.device.update(DEVICE_KEY, { revoked: true, lastError: "Dispositivo revocado" });
      return { kind: "revoked" };
    }
    await db.device.update(DEVICE_KEY, { lastError: `Manifiesto: ${err.message}` });
    return { kind: "error", error: err };
  }
}
