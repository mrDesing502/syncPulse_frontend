import { beforeAll, describe, expect, it } from "vitest";
import { freshDb, makeDevice } from "../../test/gate-helpers";
import {
  exportQrPublicKey,
  generateQrKeyPair,
  parseHlc,
  ScanRecordSchema,
  signQr,
  type QrKeyPair,
} from "../shared";
import type { GateDb } from "./db";
import { nextHlc, processScan } from "./scan";

let keys: QrKeyPair;
let publicKey: string;
beforeAll(async () => {
  keys = await generateQrKeyPair();
  publicKey = await exportQrPublicKey(keys.publicKey);
});

const qrFor = (ticketId: string, eventId = "evt") =>
  signQr({ ticketId, eventId, zona: "general" }, keys.privateKey);

async function readyDb(): Promise<GateDb> {
  const db = freshDb();
  await db.device.put(
    makeDevice({
      publicKey,
      policy: "single_entry",
      gate: { gateId: "gate-a", zone: null, direction: "in" },
      cursor: "2",
    }),
  );
  await db.tickets.bulkPut([
    { ticketId: "tkt-1", zona: "general", status: "valid", updatedAt: "2026-12-14T10:00:00Z" },
    { ticketId: "tkt-2", zona: "general", status: "revoked", updatedAt: "2026-12-14T10:00:00Z" },
  ]);
  return db;
}

describe("nextHlc", () => {
  it("avanza el contador si el reloj no avanza", () => {
    const d = { deviceId: "dev-1", hlc: "0000000001000-000004-dev-1" };
    expect(nextHlc(d, 500)).toBe("0000000001000-000005-dev-1");
    expect(nextHlc(d, 2000)).toBe("0000000002000-000000-dev-1");
  });
});

describe("processScan", () => {
  it("guarda un ScanRecord válido con uuidv7 y HLC persistido", async () => {
    const db = await readyDb();
    const now = Date.parse("2026-12-14T10:00:00.000Z");
    const out = await processScan(db, await qrFor("tkt-1"), () => now);
    expect(out.verdict).toBe("OK");

    const row = await db.scans.get(out.scanId ?? "");
    expect(row?.state).toBe("pending");
    expect(ScanRecordSchema.safeParse(row?.record).success).toBe(true);
    expect(row?.record.scannedAt).toBe("2026-12-14T10:00:00.000Z");
    const device = await db.getDevice();
    expect(device?.hlc).toBe(row?.record.hlc);
    expect(parseHlc(device?.hlc ?? "")?.wallMs).toBe(now);
  });

  it("repetido → YA_ESCANEADO; HLC monótono aunque el reloj retroceda", async () => {
    const db = await readyDb();
    const qr = await qrFor("tkt-1");
    await processScan(db, qr, () => 2_000_000);
    const second = await processScan(db, qr, () => 1_000_000);
    expect(second.verdict).toBe("YA_ESCANEADO");
    const rows = await db.scans.toArray();
    expect(rows).toHaveLength(2);
    const hlcs = rows.map((r) => r.record.hlc).sort();
    expect(hlcs[1]).toBe("0000002000000-000001-dev-1");
  });

  it("revocado y desconocido se guardan; QR de otro evento no", async () => {
    const db = await readyDb();
    expect((await processScan(db, await qrFor("tkt-2"))).verdict).toBe("REVOCADO");
    expect((await processScan(db, await qrFor("tkt-99"))).verdict).toBe("DESCONOCIDO");
    const bad = await processScan(db, await qrFor("tkt-1", "otro"));
    expect(bad).toEqual({ verdict: "QR_INVALIDO", ticketId: null, scanId: null, zona: null });
    expect(await db.scans.count()).toBe(2);
  });

  it("sin manifiesto lanza", async () => {
    const db = freshDb();
    await db.device.put(makeDevice());
    await expect(processScan(db, "x")).rejects.toThrow(/manifiesto/);
  });
});
