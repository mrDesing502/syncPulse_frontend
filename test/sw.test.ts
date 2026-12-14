import { describe, expect, it, vi } from "vitest";
import template from "../sw/sw.template.js?raw";

type Handler = (event: unknown) => void;

/** Ejecuta la plantilla del SW con un `self` simulado y devuelve sus manejadores. */
function loadSw() {
  const handlers = new Map<string, Handler>();
  const fakeSelf = {
    location: { origin: "http://localhost" },
    addEventListener: (type: string, fn: Handler) => handlers.set(type, fn),
  };
  const fakeCaches = { match: vi.fn(() => Promise.resolve(undefined)) };
  const source = template
    .replace("const VERSION = __VERSION__;", 'const VERSION = "test";')
    .replace("const PRECACHE = __PRECACHE__;", 'const PRECACHE = ["/index.html"];');
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  const run = new Function("self", "caches", "fetch", source) as (...args: unknown[]) => void;
  run(fakeSelf, fakeCaches, vi.fn());
  const fetchHandler = handlers.get("fetch");
  if (!fetchHandler) throw new Error("sin manejador fetch");
  return (url: string, init: { method?: string; mode?: string } = {}) => {
    const respondWith = vi.fn();
    fetchHandler({
      request: { url, method: init.method ?? "GET", mode: init.mode ?? "cors" },
      respondWith,
    });
    return respondWith.mock.calls.length > 0;
  };
}

describe("Service Worker", () => {
  it("nunca intercepta /api ni /health", () => {
    const handles = loadSw();
    expect(handles("http://localhost/api/v1/events/evt/manifest")).toBe(false);
    expect(handles("http://localhost/api")).toBe(false);
    expect(handles("http://localhost/health")).toBe(false);
    expect(handles("http://localhost/api/v1/sync/scans", { method: "POST" })).toBe(false);
  });

  it("no toca otros orígenes ni métodos distintos de GET", () => {
    const handles = loadSw();
    expect(handles("http://api.example.com/assets/x.js")).toBe(false);
    expect(handles("http://localhost/assets/x.js", { method: "POST" })).toBe(false);
  });

  it("sirve desde caché la navegación y los assets", () => {
    const handles = loadSw();
    expect(handles("http://localhost/puerta", { mode: "navigate" })).toBe(true);
    expect(handles("http://localhost/assets/index-abc.js")).toBe(true);
    expect(handles("http://localhost/apiario.js")).toBe(true);
  });
});
