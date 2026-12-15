import { useEffect, useState } from "react";
import { fetchHealth, type HealthResponse } from "../api/health";

export const HEALTH_POLL_MS = 15_000;

type HealthState = { kind: "checking" } | { kind: "ok"; health: HealthResponse } | { kind: "down" };

export function useHealth(intervalMs: number = HEALTH_POLL_MS): HealthState {
  const [state, setState] = useState<HealthState>({ kind: "checking" });

  useEffect(() => {
    const ctrl = new AbortController();
    const check = () => {
      fetchHealth(ctrl.signal).then(
        (health) => {
          setState(health.db === "up" ? { kind: "ok", health } : { kind: "down" });
        },
        () => {
          if (!ctrl.signal.aborted) setState({ kind: "down" });
        },
      );
    };
    check();
    const id = setInterval(check, intervalMs);
    return () => {
      clearInterval(id);
      ctrl.abort();
    };
  }, [intervalMs]);

  return state;
}

const styles = {
  checking: { dot: "bg-status-warn", text: "text-status-warn" },
  ok: { dot: "bg-status-ok", text: "text-status-ok" },
  down: { dot: "bg-status-bad", text: "text-status-bad" },
} as const;

export function HealthIndicator({ intervalMs }: { intervalMs?: number }) {
  const state = useHealth(intervalMs);
  const label =
    state.kind === "ok"
      ? `API ${state.health.api} · db ${state.health.db}`
      : state.kind === "down"
        ? "API caída"
        : "Comprobando API…";
  const s = styles[state.kind];
  return (
    <p
      role="status"
      className={`border-line bg-panel-2 flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-xs ${s.text}`}
    >
      <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${s.dot}`} />
      {label}
    </p>
  );
}
