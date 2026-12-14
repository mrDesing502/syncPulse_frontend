import { describe, expect, it, vi } from "vitest";
import { freshDb, makeDevice } from "../../test/gate-helpers";
import { refreshManifest } from "./manifest";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("manifiesto", () => {
  const manifest = (cursor: string, nextCursor: string, tickets: unknown[]) => ({
    eventId: "evt",
    publicKey: "pk",
    policy: "single_entry",
    gate: { gateId: "gate-a", zone: null, direction: "in" },
    cursor,
    nextCursor,
    tickets,
  });
  const t = (ticketId: string, status: "valid" | "revoked") => ({
    ticketId,
    zona: "general",
    status,
    updatedAt: "2026-12-14T10:00:00.000Z",
  });

  it("descarga completa y luego incremental con since=cursor", async () => {
    const db = freshDb();
    await db.device.put(makeDevice());
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(200, manifest("0", "2", [t("a", "valid"), t("b", "valid")])))
      .mockResolvedValueOnce(json(200, manifest("2", "3", [t("b", "revoked")])));
    vi.stubGlobal("fetch", fetchMock);

    expect(await refreshManifest(db)).toEqual({ kind: "ok", changed: 2 });
    expect(await refreshManifest(db)).toEqual({ kind: "ok", changed: 1 });

    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/v1/events/evt/manifest");
    expect(fetchMock.mock.calls[1]?.[0]).toBe("/api/v1/events/evt/manifest?since=2");
    const init = fetchMock.mock.calls[1]?.[1] as RequestInit;
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${"t".repeat(43)}`);
    expect((await db.tickets.get("b"))?.status).toBe("revoked");
    const device = await db.getDevice();
    expect(device?.cursor).toBe("3");
    expect(device?.policy).toBe("single_entry");
  });

  it("401 marca el dispositivo revocado", async () => {
    const db = freshDb();
    await db.device.put(makeDevice());
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(401, { error: "unauthorized" })));
    expect(await refreshManifest(db)).toEqual({ kind: "revoked" });
    expect((await db.getDevice())?.revoked).toBe(true);
  });
});
