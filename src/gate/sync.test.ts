import { describe, expect, it, vi } from "vitest";
import { freshDb, makeDevice } from "../../test/gate-helpers";
import { SyncBatchSchema, uuidv7, type ScanRecord, type SyncBatch } from "../shared";
import type { GateDb, ScanRow } from "./db";
import { backoffMs, syncNow, type SyncOptions } from "./sync";

const T0 = Date.parse("2026-12-14T10:00:00.000Z");

function scanRow(i: number): ScanRow {
  const record: ScanRecord = {
    scanId: uuidv7(T0 + i),
    deviceId: "dev-1",
    gateId: "gate-a",
    ticketId: `tkt-${String(i)}`,
    qr: "SP1.a.b",
    scannedAt: new Date(T0 + i).toISOString(),
    hlc: `${String(T0 + i).padStart(13, "0")}-000000-dev-1`,
  };
  return {
    scanId: record.scanId,
    ticketId: record.ticketId,
    record,
    verdict: "OK",
    state: "pending",
    batchId: null,
    result: null,
  };
}

async function dbWith(n: number): Promise<GateDb> {
  const db = freshDb();
  await db.device.put(makeDevice());
  await db.scans.bulkAdd(Array.from({ length: n }, (_, i) => scanRow(i)));
  return db;
}

interface Call {
  key: string | undefined;
  body: string;
  batch: SyncBatch;
}

/** fetch simulado que responde con `responder(call)`; guarda cada petición. */
function serverMock(responder: (call: Call, n: number) => Response | Error) {
  const calls: Call[] = [];
  const fetchMock = vi.fn((_url: string, init: RequestInit) => {
    const body = init.body as string;
    const headers = init.headers as Record<string, string>;
    const call = { key: headers["Idempotency-Key"], body, batch: JSON.parse(body) as SyncBatch };
    calls.push(call);
    const out = responder(call, calls.length);
    return out instanceof Error ? Promise.reject(out) : Promise.resolve(out);
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
}

const accept = (batch: SyncBatch, headers: Record<string, string> = {}) =>
  new Response(
    JSON.stringify({
      batchId: batch.batchId,
      results: batch.scans.map((s, i) =>
        i === 0 && batch.scans.length === 3
          ? { scanId: s.scanId, status: "FLAGGED", reason: "duplicate_gate" }
          : { scanId: s.scanId, status: "ACCEPTED" },
      ),
    }),
    { status: 200, headers: { "Content-Type": "application/json", ...headers } },
  );

const error = (status: number, code: string, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify({ error: code }), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });

const fast = (sleep = vi.fn(() => Promise.resolve())): SyncOptions => ({
  sleep,
  now: () => T0 + 60_000,
  random: () => 1,
});

describe("syncNow", () => {
  it("parte en lotes ≤ 200 con Idempotency-Key = batchId y aplica los resultados", async () => {
    const db = await dbWith(450);
    const calls = serverMock((c) => accept(c.batch));
    expect(await syncNow(db, fast())).toEqual({ kind: "done", batches: 3 });

    expect(calls.map((c) => c.batch.scans.length)).toEqual([200, 200, 50]);
    for (const c of calls) {
      expect(c.key).toBe(c.batch.batchId);
      expect(SyncBatchSchema.safeParse(c.batch).success).toBe(true);
    }
    expect(await db.scans.where("state").equals("synced").count()).toBe(450);
    expect(await db.batches.count()).toBe(0);
    expect((await db.getDevice())?.lastSyncAt).toBe(new Date(T0 + 60_000).toISOString());
    expect(await syncNow(db, fast())).toEqual({ kind: "idle" });
  });

  it("guarda el resultado del servidor (FLAGGED) en cada escaneo", async () => {
    const db = await dbWith(3);
    serverMock((c) => accept(c.batch));
    await syncNow(db, fast());
    const flagged = (await db.scans.toArray()).filter((s) => s.result?.status === "FLAGGED");
    expect(flagged).toHaveLength(1);
  });

  it("persiste el lote antes de enviarlo", async () => {
    const db = await dbWith(2);
    let seen: { batches: number; sending: number } | undefined;
    const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
      seen = {
        batches: await db.batches.count(),
        sending: await db.scans.where("state").equals("sending").count(),
      };
      return accept(JSON.parse(init.body as string) as SyncBatch);
    });
    vi.stubGlobal("fetch", fetchMock);
    await syncNow(db, fast());
    expect(seen).toEqual({ batches: 1, sending: 2 });
  });

  it("respuesta perdida → reintento con el mismo cuerpo → Idempotent-Replay", async () => {
    const db = await dbWith(5);
    const sleep = vi.fn(() => Promise.resolve());
    const calls = serverMock((c, n) =>
      n === 1 ? new TypeError("Failed to fetch") : accept(c.batch, { "Idempotent-Replay": "true" }),
    );
    expect(await syncNow(db, fast(sleep))).toEqual({ kind: "done", batches: 1 });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.body).toBe(calls[0]?.body);
    expect(calls[1]?.key).toBe(calls[0]?.key);
    expect(sleep).toHaveBeenCalledWith(1000);
  });

  it("503 y 429 respetan Retry-After; 5xx sin cabecera usa backoff", async () => {
    const db = await dbWith(1);
    const sleep = vi.fn(() => Promise.resolve());
    serverMock((c, n) => {
      if (n === 1) return error(503, "busy", { "Retry-After": "5" });
      if (n === 2) return error(429, "rate_limited", { "Retry-After": "12" });
      if (n === 3) return error(500, "internal");
      return accept(c.batch);
    });
    expect(await syncNow(db, fast(sleep))).toEqual({ kind: "done", batches: 1 });
    expect(sleep.mock.calls.map((c: unknown[]) => c[0])).toEqual([5000, 12000, 4000]);
  });

  it("agotados los intentos el lote queda guardado y luego se reenvía idéntico", async () => {
    const db = await dbWith(2);
    let online = false;
    const calls = serverMock((c) => (online ? accept(c.batch) : new TypeError("offline")));
    const first = await syncNow(db, { ...fast(), maxAttempts: 3 });
    expect(first.kind).toBe("retry_later");
    expect(calls).toHaveLength(3);
    const stored = await db.batches.toArray();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.attempts).toBe(3);

    await db.scans.add(scanRow(99)); // escaneo nuevo mientras tanto: va en otro lote
    online = true;
    expect(await syncNow(db, fast())).toEqual({ kind: "done", batches: 2 });
    expect(calls[3]?.body).toBe(calls[0]?.body);
    expect(calls[4]?.batch.scans).toHaveLength(1);
    expect(await db.scans.where("state").equals("synced").count()).toBe(3);
  });

  it("401 → dispositivo revocado y el sync se detiene", async () => {
    const db = await dbWith(2);
    const calls = serverMock(() => error(401, "unauthorized"));
    expect((await syncNow(db, fast())).kind).toBe("revoked");
    expect((await db.getDevice())?.revoked).toBe(true);
    expect(await db.batches.count()).toBe(1);
    expect((await syncNow(db, fast())).kind).toBe("revoked");
    expect(calls).toHaveLength(1);
  });

  it("4xx no reintentable → failed sin reintentar", async () => {
    const db = await dbWith(1);
    const calls = serverMock(() => error(400, "clock_skew_too_large"));
    const out = await syncNow(db, fast());
    expect(out.kind).toBe("failed");
    expect(calls).toHaveLength(1);
    expect((await db.batches.toArray())[0]?.lastError).toMatch(/clock_skew_too_large/);
  });

  it("llamadas concurrentes comparten la misma sincronización", async () => {
    const db = await dbWith(1);
    const calls = serverMock((c) => accept(c.batch));
    const [a, b] = await Promise.all([syncNow(db, fast()), syncNow(db, fast())]);
    expect(a).toEqual(b);
    expect(calls).toHaveLength(1);
  });
});

describe("backoffMs", () => {
  it("exponencial con tope y Retry-After", () => {
    const r = () => 1;
    expect([1, 2, 3, 10].map((a) => backoffMs(a, undefined, r))).toEqual([1000, 2000, 4000, 30000]);
    expect(backoffMs(1, undefined, () => 0)).toBe(500);
    expect(backoffMs(1, 7, r)).toBe(7000);
    expect(backoffMs(1, 9999, r)).toBe(300000);
  });
});
