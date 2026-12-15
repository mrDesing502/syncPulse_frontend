import { LogOut } from "lucide-react";
import { useCallback } from "react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="border-line bg-panel rounded-card flex flex-wrap items-center justify-between gap-3 border px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-ink font-mono text-sm">{session.eventId}</span>
          {stats.data && <Badge tone="info">{stats.data.policy}</Badge>}
        </div>
        <Button variant="secondary" onClick={onLogout}>
          <LogOut aria-hidden="true" />
          Salir
        </Button>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <StatsPanel poll={stats} />
        <ConflictsPanel session={session} poll={conflicts} onUnauthorized={onUnauthorized} />
      </div>
    </div>
  );
}
