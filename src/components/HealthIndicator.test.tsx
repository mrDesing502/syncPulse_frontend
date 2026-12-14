import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HealthIndicator } from "./HealthIndicator";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HealthIndicator", () => {
  it("muestra el estado ok", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ status: "ok", db: "up", api: "v1" }))),
      ),
    );
    render(<HealthIndicator />);
    expect(await screen.findByText("API v1 · db up")).toBeInTheDocument();
  });

  it("muestra caído si el servidor responde 503", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ status: "ok", db: "down", api: "v1" }), { status: 503 }),
        ),
      ),
    );
    render(<HealthIndicator />);
    expect(await screen.findByText("API caída")).toBeInTheDocument();
  });

  it("muestra caído ante un error de red", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new TypeError("Failed to fetch"))),
    );
    render(<HealthIndicator />);
    expect(await screen.findByText("API caída")).toBeInTheDocument();
  });
});
