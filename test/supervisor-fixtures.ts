import type { Conflict, EventStats } from "../src/shared";

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export function makeStats(over: Partial<EventStats> = {}): EventStats {
  return {
    eventId: "evt",
    policy: "single_entry",
    generatedAt: "2026-12-14T10:05:00Z",
    tickets: { total: 50, valid: 49, revoked: 1, admitted: 12, pending: 37 },
    scans: {
      total: 15,
      byStatus: { ACCEPTED: 12, REPLAY: 0, DUPLICATE_LOST: 2, REJECTED: 0, FLAGGED: 1 },
    },
    checkins: 12,
    conflicts: {
      open: 1,
      resolved: 0,
      byKind: { duplicate_gate: 1, revoked_late: 0, out_of_order: 0, over_capacity: 0 },
    },
    capacity: { event: null, inside: null },
    gates: [
      {
        gateId: "gate-a",
        name: "Puerta A",
        direction: "in",
        accepted: 8,
        flagged: 1,
        duplicateLost: 2,
        rejected: 0,
        perMinute: [
          { minute: "2026-12-14T10:00:00Z", count: 5 },
          { minute: "2026-12-14T10:02:00Z", count: 3 },
        ],
      },
      {
        gateId: "gate-b",
        name: "Puerta B",
        direction: null,
        accepted: 4,
        flagged: 0,
        duplicateLost: 0,
        rejected: 0,
        perMinute: [{ minute: "2026-12-14T10:02:00Z", count: 4 }],
      },
    ],
    devices: [
      {
        deviceId: "dev-a",
        gateId: "gate-a",
        revoked: false,
        lastSyncAt: "2026-12-14T10:04:30Z",
        clockOffsetMs: 120,
      },
      { deviceId: "dev-z", gateId: null, revoked: true, lastSyncAt: null, clockOffsetMs: null },
    ],
    ...over,
  };
}

export function makeConflict(over: Partial<Conflict> = {}): Conflict {
  return {
    id: "0193b7a0-0000-7000-8000-000000000001",
    eventId: "evt",
    ticketId: "tkt-0007",
    kind: "duplicate_gate",
    status: "open",
    scans: [
      {
        scanId: "0193b7a0-0000-7000-8000-0000000000a1",
        gateId: "gate-a",
        deviceId: "dev-a",
        scannedAt: "2026-12-14T10:01:00Z",
        correctedHlc: "1765706460000-000000-dev-a",
        status: "ACCEPTED",
      },
    ],
    resolution: null,
    createdAt: "2026-12-14T10:01:05Z",
    resolvedAt: null,
    ...over,
  };
}
