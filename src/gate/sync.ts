import { ApiError, apiFetch } from "../api/client";
import { SyncResponseSchema, type ScanResult, type SyncBatch } from "../shared";
import { DEVICE_KEY, type BatchRow, type GateDb } from "./db";
import { nextHlc } from "./scan";

/** Escaneos por lote (el servidor admite hasta `MAX_SCANS_PER_BATCH` = 500). */
export const BATCH_SIZE = 200;
/** Intentos por lote dentro de una sincronización; luego se deja para la siguiente. */
export const MAX_ATTEMPTS = 5;
const BASE_DELAY_MS = 1_000;
const MAX_DELAY_MS = 30_000;
const MAX_RETRY_AFTER_MS = 5 * 60_000;

export type SyncOutcome =
  | { kind: "idle" }
  | { kind: "done"; batches: number }
  | { kind: "no_device" }
  | { kind: "revoked"; batches: number }
  /** Error de red/5xx/429 persistente: el lote sigue guardado y se reenvía igual más tarde. */
  | { kind: "retry_later"; batches: number; error: ApiError }
  /** Error 4xx no reintentable: el lote queda guardado con `lastError`. */
  | { kind: "failed"; batches: number; error: ApiError };

export interface SyncOptions {
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  random?: () => number;
  maxAttempts?: number;
  newBatchId?: () => string;
}

/** Red caída, 408, 429 y 5xx (incluye 503 `busy`) se reintentan con el mismo cuerpo. */
export function isRetryable(err: ApiError): boolean {
  return err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500;
}

/** Espera antes del intento `attempt + 1`: `Retry-After` si viene; si no, exponencial con jitter. */
export function backoffMs(attempt: number, retryAfter: number | undefined, random: () => number) {
  if (retryAfter !== undefined) return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  const exp = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1));
  return Math.round(exp * (0.5 + random() / 2));
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/** Lote pendiente más antiguo o, si no hay, uno nuevo con ≤ BATCH_SIZE escaneos `pending`. */
async function nextBatch(
  db: GateDb,
  now: () => number,
  newBatchId: () => string,
): Promise<BatchRow | undefined> {
  return db.transaction("rw", [db.device, db.scans, db.batches], async () => {
    const existing = await db.batches.orderBy("createdAt").first();
    if (existing) return existing;
    const device = await db.getDevice();
    if (!device) return undefined;
    const pending = await db.scans.where("state").equals("pending").limit(BATCH_SIZE).toArray();
    if (pending.length === 0) return undefined;

    const nowMs = now();
    const hlc = nextHlc(device, nowMs);
    const batch: SyncBatch = {
      batchId: newBatchId(),
      deviceId: device.deviceId,
      deviceTime: new Date(nowMs).toISOString(),
      hlc,
      scans: pending.map((s) => s.record),
    };
    const row: BatchRow = {
      batchId: batch.batchId,
      scanIds: pending.map((s) => s.scanId),
      body: JSON.stringify(batch),
      attempts: 0,
      createdAt: new Date(nowMs).toISOString(),
      lastError: null,
    };
    // Se persiste antes de enviar: cada reintento reenvía exactamente este cuerpo.
    await db.batches.add(row);
    await db.scans
      .where("scanId")
      .anyOf(row.scanIds)
      .modify({ state: "sending", batchId: row.batchId });
    await db.device.update(DEVICE_KEY, { hlc });
    return row;
  });
}

async function applyResults(db: GateDb, batch: BatchRow, results: ScanResult[], now: number) {
  const byId = new Map(results.map((r) => [r.scanId, r]));
  await db.transaction("rw", [db.device, db.scans, db.batches], async () => {
    for (const scanId of batch.scanIds) {
      await db.scans.update(scanId, { state: "synced", result: byId.get(scanId) ?? null });
    }
    await db.batches.delete(batch.batchId);
    await db.device.update(DEVICE_KEY, {
      lastSyncAt: new Date(now).toISOString(),
      lastError: null,
    });
  });
}

type Delivery = "ok" | { kind: "revoked" | "retry_later" | "failed"; error: ApiError };

async function deliver(
  db: GateDb,
  batch: BatchRow,
  opts: Required<Omit<SyncOptions, "newBatchId">>,
): Promise<Delivery> {
  let attempts = batch.attempts;
  for (let attempt = 1; ; attempt++) {
    const device = await db.getDevice();
    if (!device) return "ok";
    attempts++;
    try {
      const { data } = await apiFetch(
        "/api/v1/sync/scans",
        {
          schema: SyncResponseSchema,
          method: "POST",
          body: JSON.parse(batch.body) as unknown,
          token: device.token,
          headers: { "Idempotency-Key": batch.batchId },
        },
        device.baseUrl,
      );
      await applyResults(db, batch, data.results, opts.now());
      return "ok";
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      const message = `Sync: ${err.message}`;
      await db.batches.update(batch.batchId, { attempts, lastError: message });
      if (err.status === 401) {
        await db.device.update(DEVICE_KEY, { revoked: true, lastError: "Dispositivo revocado" });
        return { kind: "revoked", error: err };
      }
      await db.device.update(DEVICE_KEY, { lastError: message });
      if (!isRetryable(err)) return { kind: "failed", error: err };
      if (attempt >= opts.maxAttempts) return { kind: "retry_later", error: err };
      await opts.sleep(backoffMs(attempt, err.retryAfter, opts.random));
    }
  }
}

async function runSync(db: GateDb, options: SyncOptions): Promise<SyncOutcome> {
  const opts = {
    sleep: options.sleep ?? defaultSleep,
    now: options.now ?? Date.now,
    random: options.random ?? Math.random,
    maxAttempts: options.maxAttempts ?? MAX_ATTEMPTS,
  };
  const newBatchId = options.newBatchId ?? (() => crypto.randomUUID());
  let batches = 0;
  for (;;) {
    const device = await db.getDevice();
    if (!device) return { kind: "no_device" };
    if (device.revoked) return { kind: "revoked", batches };
    const batch = await nextBatch(db, opts.now, newBatchId);
    if (!batch) return batches === 0 ? { kind: "idle" } : { kind: "done", batches };
    const result = await deliver(db, batch, opts);
    if (result !== "ok") return { ...result, batches };
    batches++;
  }
}

const running = new WeakMap<GateDb, Promise<SyncOutcome>>();

/**
 * Envía los escaneos pendientes en lotes ≤ 200 con `Idempotency-Key = batchId`. Una sola
 * sincronización a la vez por base: llamadas concurrentes comparten la promesa en curso.
 */
export function syncNow(db: GateDb, options: SyncOptions = {}): Promise<SyncOutcome> {
  const inFlight = running.get(db);
  if (inFlight) return inFlight;
  const p = runSync(db, options).finally(() => running.delete(db));
  running.set(db, p);
  return p;
}
