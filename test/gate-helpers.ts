import "fake-indexeddb/auto";
import { afterEach } from "vitest";
import { DEVICE_KEY, GateDb, type DeviceRow } from "../src/gate/db";

let n = 0;
let open: GateDb[] = [];

/** Base IndexedDB (fake-indexeddb) nueva por test; se borra al terminar. */
export function freshDb(): GateDb {
  const d = new GateDb(`test-db-${String(++n)}`);
  open.push(d);
  return d;
}

afterEach(async () => {
  await Promise.all(open.map((d) => d.delete()));
  open = [];
});

export function makeDevice(over: Partial<DeviceRow> = {}): DeviceRow {
  return {
    id: DEVICE_KEY,
    deviceId: "dev-1",
    eventId: "evt",
    gateId: "gate-a",
    name: "Tablet A",
    baseUrl: "",
    token: "t".repeat(43),
    publicKey: null,
    policy: null,
    gate: null,
    cursor: null,
    manifestAt: null,
    hlc: "0000000000000-000000-dev-1",
    revoked: false,
    lastSyncAt: null,
    lastError: null,
    ...over,
  };
}
