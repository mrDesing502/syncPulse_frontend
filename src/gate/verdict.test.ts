import { describe, expect, it } from "vitest";
import { generateQrKeyPair, signQr } from "../shared";
import { decideVerdict, verifyGateQr, type VerdictInput } from "./verdict";

const okVerification: VerdictInput["verification"] = {
  ok: true,
  payload: { v: 1, ticketId: "tkt-1", eventId: "evt", zona: "general" },
};

const base: VerdictInput = {
  verification: okVerification,
  ticket: { zona: "general", status: "valid" },
  gate: { zone: null },
  policy: "single_entry",
  alreadyScanned: false,
};

describe("decideVerdict", () => {
  it("OK con boleto válido", () => {
    expect(decideVerdict(base)).toBe("OK");
  });

  it("QR_INVALIDO si la verificación falla", () => {
    expect(decideVerdict({ ...base, verification: { ok: false, reason: "bad_signature" } })).toBe(
      "QR_INVALIDO",
    );
  });

  it("DESCONOCIDO si el boleto no está en el manifiesto", () => {
    expect(decideVerdict({ ...base, ticket: undefined })).toBe("DESCONOCIDO");
  });

  it("REVOCADO antes que zona o repetido", () => {
    expect(
      decideVerdict({
        ...base,
        ticket: { zona: "vip", status: "revoked" },
        gate: { zone: "general" },
        alreadyScanned: true,
      }),
    ).toBe("REVOCADO");
  });

  it("OTRA_ZONA solo si la puerta tiene zona", () => {
    const vip = { ...base, ticket: { zona: "vip", status: "valid" as const } };
    expect(decideVerdict({ ...vip, gate: { zone: "general" } })).toBe("OTRA_ZONA");
    expect(decideVerdict({ ...vip, gate: { zone: null } })).toBe("OK");
    expect(decideVerdict({ ...vip, gate: null })).toBe("OK");
  });

  it("YA_ESCANEADO salvo en entry_exit", () => {
    expect(decideVerdict({ ...base, alreadyScanned: true })).toBe("YA_ESCANEADO");
    expect(decideVerdict({ ...base, alreadyScanned: true, policy: "checkpoints" })).toBe(
      "YA_ESCANEADO",
    );
    expect(decideVerdict({ ...base, alreadyScanned: true, policy: "entry_exit" })).toBe("OK");
  });
});

describe("verifyGateQr", () => {
  it("acepta un QR firmado del evento y rechaza otro evento, firma ajena y basura", async () => {
    const keys = await generateQrKeyPair();
    const other = await generateQrKeyPair();
    const qr = await signQr(
      { ticketId: "tkt-1", eventId: "evt", zona: "general" },
      keys.privateKey,
    );

    expect(await verifyGateQr(qr, keys.publicKey, "evt")).toMatchObject({ ok: true });
    expect(await verifyGateQr(qr, keys.publicKey, "otro")).toEqual({
      ok: false,
      reason: "wrong_event",
    });
    expect(await verifyGateQr(qr, other.publicKey, "evt")).toEqual({
      ok: false,
      reason: "bad_signature",
    });
    expect(await verifyGateQr("hola", keys.publicKey, "evt")).toEqual({
      ok: false,
      reason: "malformed",
    });
    expect(await verifyGateQr("x".repeat(2000), keys.publicKey, "evt")).toEqual({
      ok: false,
      reason: "malformed",
    });
  });
});
