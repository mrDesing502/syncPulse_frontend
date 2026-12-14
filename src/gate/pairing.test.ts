import { describe, expect, it, vi } from "vitest";
import { freshDb, makeDevice } from "../../test/gate-helpers";
import { normalizeBaseUrl, pairDevice, PairError, unpairDevice } from "./pairing";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const input = {
  baseUrl: "http://localhost:3000/",
  pairingKey: "clave",
  eventId: "evt",
  gateId: "gate-a",
  name: "Tablet A",
};

describe("pareo", () => {
  it("normaliza la URL base", () => {
    expect(normalizeBaseUrl("  http://x:3000// ")).toBe("http://x:3000");
    expect(normalizeBaseUrl("")).toBe("");
    expect(() => normalizeBaseUrl("ftp://x")).toThrow(PairError);
  });

  it("guarda el token en IndexedDB y llama a la API con la URL base", async () => {
    const db = freshDb();
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        json(201, { deviceId: "dev-9", eventId: "evt", gateId: "gate-a", token: "k".repeat(43) }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const device = await pairDevice(db, input);
    expect(device.token).toBe("k".repeat(43));
    expect(device.hlc).toBe("0000000000000-000000-dev-9");
    expect((await db.getDevice())?.deviceId).toBe("dev-9");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/api/v1/devices/pair",
      expect.objectContaining({ method: "POST" }),
    );
    expect(localStorage.length).toBe(0);
  });

  it("traduce errores del servidor", async () => {
    const db = freshDb();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(json(401, { error: "invalid_pairing_key" }))),
    );
    await expect(pairDevice(db, input)).rejects.toMatchObject({ code: "invalid_pairing_key" });
    await expect(pairDevice(db, { ...input, gateId: " " })).rejects.toMatchObject({
      code: "invalid_input",
    });
    expect(await db.getDevice()).toBeUndefined();
  });

  it("desparear borra todo", async () => {
    const db = freshDb();
    await db.device.put(makeDevice());
    await unpairDevice(db);
    expect(await db.getDevice()).toBeUndefined();
  });
});
