import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePolling } from "./usePolling";

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  setHidden(false);
});

/** Deja correr promesas pendientes sin avanzar el reloj. */
const flush = () => act(() => vi.advanceTimersByTimeAsync(0));

describe("usePolling", () => {
  it("sondea al terminar cada petición y conserva los datos si falla", async () => {
    let n = 0;
    const load = vi.fn(() => {
      n += 1;
      return n === 2 ? Promise.reject(new Error("caída")) : Promise.resolve(n);
    });
    const { result } = renderHook(() => usePolling(load, 5000));
    await flush();
    expect(result.current.data).toBe(1);
    expect(result.current.lastOkAt).not.toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(load).toHaveBeenCalledTimes(2);
    expect(result.current.data).toBe(1);
    expect(result.current.error).toBeInstanceOf(Error);

    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(result.current.data).toBe(3);
    expect(result.current.error).toBeNull();
  });

  it("no solapa: mientras una petición sigue en curso no arranca otra", async () => {
    const load = vi.fn(() => new Promise<number>(() => undefined));
    renderHook(() => usePolling(load, 5000));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("refrescar aborta la petición en curso", async () => {
    const signals: AbortSignal[] = [];
    const load = vi.fn((signal: AbortSignal) => {
      signals.push(signal);
      return new Promise<number>(() => undefined);
    });
    const { result } = renderHook(() => usePolling(load, 5000));
    await flush();
    act(() => {
      result.current.refresh();
    });
    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
  });

  it("se pausa con la pestaña oculta y refresca al volver", async () => {
    const load = vi.fn(() => Promise.resolve(1));
    renderHook(() => usePolling(load, 5000));
    await flush();
    expect(load).toHaveBeenCalledTimes(1);

    act(() => {
      setHidden(true);
    });
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(load).toHaveBeenCalledTimes(1);

    act(() => {
      setHidden(false);
    });
    await flush();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
