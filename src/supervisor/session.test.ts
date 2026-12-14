import { beforeEach, describe, expect, it } from "vitest";
import { clearSession, loadSession, saveSession, SESSION_KEY } from "./session";

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
});

describe("sesión del supervisor", () => {
  it("guarda solo en sessionStorage y se borra al salir", () => {
    saveSession({ adminKey: "secreta", eventId: "evt" });
    expect(loadSession()).toEqual({ adminKey: "secreta", eventId: "evt" });
    expect(localStorage.length).toBe(0);
    clearSession();
    expect(loadSession()).toBeNull();
  });

  it("ignora contenido corrupto", () => {
    sessionStorage.setItem(SESSION_KEY, "{no json");
    expect(loadSession()).toBeNull();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ adminKey: "" }));
    expect(loadSession()).toBeNull();
  });
});
