import { describe, expect, it } from "vitest";
import { API_VERSION, ManifestSchema, uuidv7 } from "../src/shared/index.js";

describe("contrato compartido", () => {
  it("parsea un manifiesto válido", () => {
    const m = ManifestSchema.parse({
      eventId: "evt-congreso-2026",
      publicKey: "abc",
      policy: "single_entry",
      gate: { gateId: "gate-a", zone: "general", direction: "in" },
      cursor: "0",
      nextCursor: "1",
      tickets: [
        {
          ticketId: "tkt-0001",
          zona: "general",
          status: "valid",
          updatedAt: "2026-01-01T00:00:00Z",
        },
      ],
    });
    expect(m.tickets).toHaveLength(1);
    expect(API_VERSION).toBe("v1");
  });

  it("rechaza un manifiesto inválido", () => {
    expect(ManifestSchema.safeParse({ eventId: "" }).success).toBe(false);
  });

  it("uuidv7 genera v7 y respeta el tiempo", () => {
    const id = uuidv7(1_700_000_000_000);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(uuidv7(1_700_000_000_000).slice(0, 13)).toBe(id.slice(0, 13));
  });
});
