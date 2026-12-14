import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useSyncExternalStore } from "react";
import type { DeviceRow, GateDb } from "./db";
import { MANIFEST_INTERVAL_MS, refreshManifest } from "./manifest";
import { syncNow } from "./sync";

/** Reintento de sync con la app abierta (además de al escanear y al volver la red). */
export const SYNC_INTERVAL_MS = 15_000;

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}

/** undefined = cargando; null = sin parear. */
export function useDevice(db: GateDb): DeviceRow | null | undefined {
  return useLiveQuery(async () => (await db.getDevice()) ?? null, [db]);
}

export interface GateStats {
  /** Escaneos aún no confirmados por el servidor (`pending` + `sending`). */
  pending: number;
  synced: number;
  flagged: number;
  duplicateLost: number;
  rejected: number;
}

export function useGateStats(db: GateDb): GateStats | undefined {
  return useLiveQuery(async () => {
    const pending = await db.scans.where("state").anyOf("pending", "sending").count();
    const synced = await db.scans.where("state").equals("synced").toArray();
    const count = (status: string) => synced.filter((s) => s.result?.status === status).length;
    return {
      pending,
      synced: synced.length,
      flagged: count("FLAGGED"),
      duplicateLost: count("DUPLICATE_LOST"),
      rejected: count("REJECTED"),
    };
  }, [db]);
}

const ignore = () => undefined;

/** Pide un sync si hay red (no lanza: el error queda en `device.lastError`). */
export function requestSync(db: GateDb): void {
  if (navigator.onLine) syncNow(db).then(ignore, ignore);
}

/**
 * Trabajo de fondo de la puerta pareada: manifiesto al montar, al volver la red y cada 60 s;
 * sync al montar, al volver la red y cada 15 s.
 */
export function useGateRunner(db: GateDb, deviceId: string | undefined, revoked: boolean): void {
  useEffect(() => {
    if (deviceId === undefined || revoked) return;
    const ctrl = new AbortController();
    const manifest = () => {
      if (navigator.onLine) refreshManifest(db, ctrl.signal).then(ignore, ignore);
    };
    const both = () => {
      if (!navigator.onLine) return;
      refreshManifest(db, ctrl.signal)
        .then(() => syncNow(db))
        .then(ignore, ignore);
    };
    both();
    window.addEventListener("online", both);
    const manifestTimer = setInterval(manifest, MANIFEST_INTERVAL_MS);
    const syncTimer = setInterval(() => {
      requestSync(db);
    }, SYNC_INTERVAL_MS);
    return () => {
      ctrl.abort();
      window.removeEventListener("online", both);
      clearInterval(manifestTimer);
      clearInterval(syncTimer);
    };
  }, [db, deviceId, revoked]);
}
