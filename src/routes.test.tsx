import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "./routes";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new TypeError("offline"))),
  );
});

describe("rutas", () => {
  it("portada con dos tarjetas", () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/"] })} />);
    // La navegación del shell repite estos enlaces: se comprueban las tarjetas dentro de <main>.
    const main = within(screen.getByRole("main"));
    expect(main.getByRole("link", { name: /Puerta/ })).toHaveAttribute("href", "/puerta");
    expect(main.getByRole("link", { name: /Supervisor/ })).toHaveAttribute("href", "/supervisor");
  });

  it("/puerta sin parear muestra el formulario de pareo", async () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/puerta"] })} />);
    expect(screen.getByRole("heading", { name: "Puerta" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Parear" })).toBeInTheDocument();
  });

  it("/supervisor sin sesión muestra el acceso", () => {
    sessionStorage.clear();
    render(
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ["/supervisor"] })} />,
    );
    expect(screen.getByRole("heading", { name: "Supervisor" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeInTheDocument();
  });
});
