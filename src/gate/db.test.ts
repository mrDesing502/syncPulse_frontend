import { describe, expect, it } from "vitest";
import { freshDb, makeDevice } from "../../test/gate-helpers";

const device = makeDevice();

describe("GateDb", () => {
  it("guarda el dispositivo como fila única", async () => {
    const db = freshDb();
    await db.device.put(device);
    await db.device.put({ ...device, name: "Otra" });
    expect(await db.device.count()).toBe(1);
    expect((await db.getDevice())?.name).toBe("Otra");
  });

  it("consulta escaneos por estado y lotes con el cuerpo exacto", async () => {
    const db = freshDb();
    const record = {
      scanId: "0190a000-0000-7000-8000-000000000001",
      deviceId: "dev-1",
      gateId: "gate-a",
      ticketId: "tkt-1",
      qr: "SP1.x.y",
      scannedAt: "2026-12-14T10:00:00.000Z",
      hlc: "1765706400000-000000-dev-1",
    };
    await db.scans.bulkPut([
      {
        scanId: "a",
        ticketId: "tkt-1",
        record,
        verdict: "OK",
        state: "pending",
        batchId: null,
        result: null,
      },
      {
        scanId: "b",
        ticketId: "tkt-2",
        record,
        verdict: "OK",
        state: "synced",
        batchId: "x",
        result: null,
      },
    ]);
    expect(await db.scans.where("state").equals("pending").count()).toBe(1);
    expect(await db.scans.where("ticketId").equals("tkt-2").count()).toBe(1);

    const body = JSON.stringify({ batchId: "x", scans: [record] });
    await db.batches.put({
      batchId: "x",
      scanIds: ["b"],
      body,
      attempts: 0,
      createdAt: "2026-12-14T10:00:00.000Z",
      lastError: null,
    });
    expect((await db.batches.get("x"))?.body).toBe(body);
  });

  it("wipe borra todo", async () => {
    const db = freshDb();
    await db.device.put(device);
    await db.tickets.put({
      ticketId: "tkt-1",
      zona: "general",
      status: "valid",
      updatedAt: "2026-12-14T10:00:00.000Z",
    });
    await db.wipe();
    expect(await db.device.count()).toBe(0);
    expect(await db.tickets.count()).toBe(0);
  });
});
