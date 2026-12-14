import { useCallback, useEffect, useRef, useState } from "react";

export interface PollState<T> {
  /** Últimos datos buenos; se conservan aunque falle un refresco. */
  data: T | undefined;
  /** Error del último intento (`null` si fue bien). */
  error: unknown;
  /** Momento (ms) del último refresco correcto. */
  lastOkAt: number | null;
}

/**
 * Sondea `load` cada `intervalMs` sin solapar peticiones: la siguiente se programa al terminar
 * la anterior y un refresco manual aborta la que esté en curso. Con la pestaña oculta se aborta
 * y se pausa; al volver a ser visible refresca enseguida. `load` debe ser estable (useCallback).
 */
export function usePolling<T>(
  load: (signal: AbortSignal) => Promise<T>,
  intervalMs: number,
): PollState<T> & { refresh: () => void } {
  const [state, setState] = useState<PollState<T>>({
    data: undefined,
    error: null,
    lastOkAt: null,
  });
  const refreshRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;

    // Función (no condición en línea): `disposed` y `hidden` cambian durante el `await`.
    const active = () => !disposed && !document.hidden;

    const stop = () => {
      clearTimeout(timer);
      controller?.abort();
      controller = null;
    };

    const run = async () => {
      stop();
      if (!active()) return;
      const c = new AbortController();
      controller = c;
      try {
        const data = await load(c.signal);
        if (c.signal.aborted) return;
        setState({ data, error: null, lastOkAt: Date.now() });
      } catch (error) {
        if (c.signal.aborted) return;
        setState((s) => ({ ...s, error }));
      }
      controller = null;
      if (active()) {
        timer = setTimeout(() => void run(), intervalMs);
      }
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else void run();
    };

    refreshRef.current = () => void run();
    document.addEventListener("visibilitychange", onVisibility);
    void run();
    return () => {
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load, intervalMs]);

  const refresh = useCallback(() => {
    refreshRef.current();
  }, []);
  return { ...state, refresh };
}
