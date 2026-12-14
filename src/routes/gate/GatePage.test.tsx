import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { freshDb } from "../../../test/gate-helpers";
import {
  exportQrPublicKey,
  generateQrKeyPair,
  signQr,
  type QrKeyPair,
  type SyncBatch,
} from "../../shared";
import { GatePage } from "./GatePage";

let keys: QrKeyPair;
let publicKey: string;
beforeAll(async () => {
  keys = await generateQrKeyPair();
  publicKey = await exportQrPublicKey(keys.publicKey);
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

/** Servidor simulado: pareo, manifiesto y sync (todo ACCEPTED). */
function fakeServer() {
  const synced: SyncBatch[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init: RequestInit) => {
      if (url.endsWith("/devices/pair")) {
        return Promise.resolve(
          json(201, { deviceId: "dev-1", eventId: "evt", gateId: "gate-a", token: "k".repeat(43) }),
        );
      }
      if (url.includes("/manifest")) {
        return Promise.resolve(
          json(200, {
            eventId: "evt",
            publicKey,
            policy: "single_entry",
            gate: { gateId: "gate-a", zone: null, direction: "in" },
            cursor: "0",
            nextCursor: "1",
            tickets: [
              {
                ticketId: "tkt-1",
                zona: "general",
                status: "valid",
                updatedAt: "2026-12-14T10:00:00Z",
              },
            ],
          }),
        );
      }
      if (url.endsWith("/sync/scans")) {
        const batch = JSON.parse(init.body as string) as SyncBatch;
        synced.push(batch);
        return Promise.resolve(
          json(200, {
            batchId: batch.batchId,
            results: batch.scans.map((s) => ({ scanId: s.scanId, status: "ACCEPTED" })),
          }),
        );
      }
      return Promise.reject(new TypeError("offline"));
    }),
  );
  return synced;
}

describe("GatePage", () => {
  it("parea, valida un QR pegado y lo sincroniza", async () => {
    const user = userEvent.setup();
    const db = freshDb();
    const synced = fakeServer();
    render(<GatePage db={db} />);

    await user.type(await screen.findByLabelText("Clave de pareo"), "clave");
    await user.type(screen.getByLabelText("Evento"), "evt");
    await user.type(screen.getByLabelText("Puerta"), "gate-a");
    await user.type(screen.getByLabelText("Nombre del dispositivo"), "Tablet A");
    await user.click(screen.getByRole("button", { name: "Parear" }));

    const input = await screen.findByLabelText("Pegar QR");
    await waitFor(() => {
      expect(input).toBeEnabled();
    });
    const qr = await signQr(
      { ticketId: "tkt-1", eventId: "evt", zona: "general" },
      keys.privateKey,
    );
    await user.type(input, qr);
    await user.click(screen.getByRole("button", { name: "Validar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Adelante");
    await waitFor(() => {
      expect(synced).toHaveLength(1);
    });
    const bar = screen.getByRole("region", { name: "Estado de la puerta" });
    await waitFor(() => {
      expect(within(bar).getByText("Pendientes").nextSibling).toHaveTextContent("0");
    });
    expect(localStorage.length).toBe(0);
  });
});
