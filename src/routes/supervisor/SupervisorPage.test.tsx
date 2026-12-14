import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { json, makeConflict, makeStats } from "../../../test/supervisor-fixtures";
import type { Conflict } from "../../shared";
import { SESSION_KEY } from "../../supervisor/session";
import { SupervisorPage } from "./SupervisorPage";

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;

function stubFetch(handler: Handler) {
  const fn = vi.fn((url: string, init: RequestInit) => Promise.resolve(handler(url, init)));
  vi.stubGlobal("fetch", fn);
  return fn;
}

/** Servidor con stats fijas y una lista de conflictos mutable. */
function fakeServer(open: Conflict[], resolve?: Handler) {
  return stubFetch((url, init) => {
    if (url.endsWith("/stats")) return json(200, makeStats());
    if (url.includes("/conflicts?status=open"))
      return json(200, { eventId: "evt", conflicts: open });
    if (url.endsWith("/resolve") && resolve) return resolve(url, init);
    return json(404, { error: "not_found" });
  });
}

const login = () => {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({ adminKey: "secreta", eventId: "evt" }));
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SupervisorPage · acceso", () => {
  it("entra con clave y evento, los guarda solo en sessionStorage y «Salir» los borra", async () => {
    const user = userEvent.setup();
    const fn = fakeServer([]);
    render(<SupervisorPage />);

    await user.type(screen.getByLabelText("Clave de supervisor"), "secreta");
    await user.type(screen.getByLabelText("Evento"), "evt");
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("heading", { name: "Estadísticas" })).toBeInTheDocument();
    expect(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "null")).toEqual({
      adminKey: "secreta",
      eventId: "evt",
    });
    expect(localStorage.length).toBe(0);
    await waitFor(() => {
      expect(fn).toHaveBeenCalled();
    });
    const [url, init] = fn.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain("secreta");
    expect(init.headers).toMatchObject({ Authorization: "Bearer secreta" });

    await user.click(screen.getByRole("button", { name: "Salir" }));
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
  });

  it("un 401 vuelve al acceso con aviso y borra la sesión", async () => {
    login();
    stubFetch(() => json(401, { error: "unauthorized" }));
    render(<SupervisorPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("rechazada (401)");
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
  });
});

describe("SupervisorPage · stats", () => {
  it("muestra KPIs, tabla por puerta, barras por minuto y dispositivos", async () => {
    login();
    fakeServer([]);
    render(<SupervisorPage />);

    const kpis = await screen
      .findByRole("list", { name: "Indicadores" })
      .catch(() => screen.findByLabelText("Indicadores"));
    expect(within(kpis).getByText("12 / 49")).toBeInTheDocument();
    expect(within(kpis).getByText("Conflictos abiertos").nextSibling).toHaveTextContent("1");

    const table = screen.getByRole("table", { name: "Por puerta" });
    const rowA = within(table).getByRole("row", { name: /Puerta A/ });
    expect(rowA).toHaveTextContent("entrada");
    expect(within(table).getAllByRole("row")).toHaveLength(3);

    const chart = screen.getByRole("img", { name: /Ingresos por minuto/ });
    expect(chart.querySelectorAll("rect")).toHaveLength(3);
    expect(chart.querySelector("desc")).toHaveTextContent("12 ingresos en 3 minutos; pico de 7");

    const devices = screen.getByRole("list", { name: "Dispositivos" });
    expect(within(devices).getByText(/dev-a/)).toBeInTheDocument();
    expect(within(devices).getByText("revocado")).toBeInTheDocument();
    expect(within(devices).getByText("reloj +120 ms")).toBeInTheDocument();
    expect(screen.getAllByText(/^Actualizado /).length).toBeGreaterThan(0);
  });
});

describe("SupervisorPage · conflictos", () => {
  it("aprueba con nota, envía el cuerpo del contrato y refresca la lista", async () => {
    login();
    const user = userEvent.setup();
    const open = [makeConflict()];
    const fn = fakeServer(open, (_url, init) => {
      open.length = 0;
      const body = JSON.parse(init.body as string) as {
        decision: "approve" | "deny";
        note?: string;
      };
      return json(200, makeConflict({ status: "resolved", resolution: body }));
    });
    render(<SupervisorPage />);

    const card = await screen.findByRole("listitem", { name: "Conflicto tkt-0007" });
    expect(card).toHaveTextContent("Doble entrada en puertas distintas");
    await user.type(within(card).getByLabelText("Nota (opcional)"), "  mismo grupo  ");
    await user.click(within(card).getByRole("button", { name: "Aprobar" }));

    expect(await screen.findByText("No hay conflictos abiertos.")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Conflicto de tkt-0007 aprobado.");
    const post = fn.mock.calls.find(([u]) => u.endsWith("/resolve"));
    expect(post?.[0]).toBe("/api/v1/conflicts/0193b7a0-0000-7000-8000-000000000001/resolve");
    expect(post?.[1].method).toBe("POST");
    expect(JSON.parse(post?.[1].body as string)).toEqual({
      decision: "approve",
      note: "mismo grupo",
    });
  });

  it("409: avisa de que ya estaba resuelto y refresca", async () => {
    login();
    const user = userEvent.setup();
    const open = [makeConflict()];
    fakeServer(open, () => {
      open.length = 0;
      return json(409, { error: "already_resolved" });
    });
    render(<SupervisorPage />);

    const card = await screen.findByRole("listitem", { name: "Conflicto tkt-0007" });
    await user.click(within(card).getByRole("button", { name: "Denegar" }));

    expect(await screen.findByRole("status")).toHaveTextContent("ya estaba resuelto");
    expect(await screen.findByText("No hay conflictos abiertos.")).toBeInTheDocument();
  });

  it("deniega sin nota: el cuerpo no lleva `note`", async () => {
    login();
    const user = userEvent.setup();
    const open = [makeConflict()];
    const fn = fakeServer(open, () => {
      open.length = 0;
      return json(200, makeConflict({ status: "resolved", resolution: { decision: "deny" } }));
    });
    render(<SupervisorPage />);

    const card = await screen.findByRole("listitem", { name: "Conflicto tkt-0007" });
    await user.click(within(card).getByRole("button", { name: "Denegar" }));
    await screen.findByText("No hay conflictos abiertos.");
    const post = fn.mock.calls.find(([u]) => u.endsWith("/resolve"));
    expect(JSON.parse(post?.[1].body as string)).toEqual({ decision: "deny" });
  });
});
