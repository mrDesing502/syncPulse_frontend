import { describeError } from "../../supervisor/api";
import { formatClock } from "../../supervisor/chart";
import type { PollState } from "../../supervisor/usePolling";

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
      <span className="text-ink-dim" aria-live="polite">
        {poll.lastOkAt === null
          ? "Sin datos aún"
          : `Actualizado ${formatClock(poll.lastOkAt, true)}`}
      </span>
      {failed && (
        <span role="alert" className="text-status-warn">
          No se pudo actualizar {label}: {describeError(poll.error)}
          {poll.data !== undefined ? " Se muestran los últimos datos." : ""}
        </span>
      )}
      <button
        type="button"
        onClick={poll.refresh}
        className="border-line text-ink rounded border px-2 py-0.5"
      >
        Actualizar {label}
      </button>
    </div>
  );
}
