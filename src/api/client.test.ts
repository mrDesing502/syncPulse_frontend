import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { ApiError, apiFetch } from "./client";

const Schema = z.object({ ok: z.boolean() });

function stubFetch(res: Response | Error) {
  const fn = vi.fn<typeof fetch>(() =>
    res instanceof Error ? Promise.reject(res) : Promise.resolve(res),
  );
  vi.stubGlobal("fetch", fn);
  return fn;
}

async function caught(p: Promise<unknown>): Promise<ApiError> {
  try {
    await p;
  } catch (e) {
    if (e instanceof ApiError) return e;
    throw e;
  }
  throw new Error("no lanzó");
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiFetch", () => {
  it("200 válido: devuelve datos y cabeceras, envía Bearer y cuerpo JSON", async () => {
    const fn = stubFetch(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Idempotent-Replay": "true" },
      }),
    );
    const r = await apiFetch("/api/v1/x", {
      schema: Schema,
      method: "POST",
      body: { a: 1 },
      token: "tok",
      headers: { "Idempotency-Key": "k1" },
    });
    expect(r.data).toEqual({ ok: true });
    expect(r.idempotentReplay).toBe(true);
    const [url, init] = fn.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/v1/x");
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toMatchObject({
      Authorization: "Bearer tok",
      "Content-Type": "application/json",
      "Idempotency-Key": "k1",
    });
  });

  it("200 con forma inválida: invalid_response", async () => {
    stubFetch(new Response(JSON.stringify({ ok: "si" }), { status: 200 }));
    const e = await caught(apiFetch("/x", { schema: Schema }));
    expect(e).toMatchObject({ status: 200, code: "invalid_response" });
  });

  it("401: código del servidor", async () => {
    stubFetch(new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 }));
    const e = await caught(apiFetch("/x", { schema: Schema }));
    expect(e).toMatchObject({ status: 401, code: "unauthorized", retryAfter: undefined });
  });

  it("429: lee Retry-After en segundos", async () => {
    stubFetch(
      new Response(JSON.stringify({ error: "too_many_attempts" }), {
        status: 429,
        headers: { "Retry-After": "12" },
      }),
    );
    const e = await caught(apiFetch("/x", { schema: Schema }));
    expect(e).toMatchObject({ status: 429, code: "too_many_attempts", retryAfter: 12 });
  });

  it("503 sin cuerpo JSON: http_error", async () => {
    stubFetch(new Response("Service Unavailable", { status: 503 }));
    const e = await caught(apiFetch("/x", { schema: Schema }));
    expect(e).toMatchObject({ status: 503, code: "http_error" });
  });

  it("error de red: status 0 network_error", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const e = await caught(apiFetch("/x", { schema: Schema }));
    expect(e).toMatchObject({ status: 0, code: "network_error" });
  });

  it("antepone la URL base", async () => {
    const fn = stubFetch(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await apiFetch("/health", { schema: Schema }, "http://localhost:3000");
    expect(fn.mock.calls[0]?.[0]).toBe("http://localhost:3000/health");
  });
});
