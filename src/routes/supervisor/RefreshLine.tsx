import { RefreshCw, TriangleAlert } from "lucide-react";
import { describeError } from "../../supervisor/api";
import { formatClock } from "../../supervisor/chart";
import type { PollState } from "../../supervisor/usePolling";
import { Button } from "../../components/ui/Button";

/** Último refresco correcto y, si el último intento falló, el error sin ocultar los datos. */
export function RefreshLine({
  poll,
  label,
}: {
  poll: PollState<unknown> & { refresh: () => void };
  label: string;
}) {
  const failed = poll.error !== null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-ink-dim flex items-center gap-1.5" aria-live="polite">
        <span
          aria-hidden="true"
          className={`size-1.5 rounded-full ${poll.lastOkAt === null ? "bg-ink-dim" : failed ? "bg-status-warn" : "bg-status-ok"}`}
        />
        {poll.lastOkAt === null
          ? "Sin datos aún"
          : `Actualizado ${formatClock(poll.lastOkAt, true)}`}
      </span>
      {failed && (
        <span role="alert" className="text-status-warn flex items-center gap-1.5">
          <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
          <span>
            No se pudo actualizar {label}: {describeError(poll.error)}
            {poll.data !== undefined ? " Se muestran los últimos datos." : ""}
          </span>
        </span>
      )}
      <Button variant="ghost" onClick={poll.refresh} className="text-xs [&_svg]:size-4">
        <RefreshCw aria-hidden="true" />
        Actualizar {label}
      </Button>
    </div>
  );
}
