import { useCallback } from "react";
import { fetchOpenConflicts, fetchStats, isUnauthorized } from "../../supervisor/api";
import type { SupervisorSession } from "../../supervisor/session";
import { usePolling } from "../../supervisor/usePolling";
import { ConflictsPanel } from "./ConflictsPanel";
import { StatsPanel } from "./StatsPanel";

export const POLL_MS = 5_000;

export function Dashboard({
  session,
  onLogout,
  onUnauthorized,
}: {
  session: SupervisorSession;
  onLogout: () => void;
  onUnauthorized: () => void;
}) {
  /** Cualquier 401 devuelve al acceso; el error se relanza para el estado del sondeo. */
  const guard = useCallback(
    async <T,>(p: Promise<T>): Promise<T> => {
      try {
        return await p;
      } catch (err) {
        if (isUnauthorized(err)) onUnauthorized();
        throw err;
      }
    },
    [onUnauthorized],
  );
  const loadStats = useCallback(
    (signal: AbortSignal) => guard(fetchStats(session, signal)),
    [guard, session],
  );
  const loadConflicts = useCallback(
    (signal: AbortSignal) => guard(fetchOpenConflicts(session, signal)),
    [guard, session],
  );
  const stats = usePolling(loadStats, POLL_MS);
  const conflicts = usePolling(loadConflicts, POLL_MS);

  return (
    <div className="mt-4 grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-ink-dim font-mono text-sm">
          {session.eventId}
          {stats.data ? ` · ${stats.data.policy}` : ""}
        </p>
        <button
          type="button"
          onClick={onLogout}
          className="border-line rounded border px-4 py-2 text-sm"
        >
          Salir
        </button>
      </div>
      <StatsPanel poll={stats} />
      <ConflictsPanel session={session} poll={conflicts} onUnauthorized={onUnauthorized} />
    </div>
  );
}
