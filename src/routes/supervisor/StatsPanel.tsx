import type { EventStats } from "../../shared";
import { formatClock } from "../../supervisor/chart";
import type { PollState } from "../../supervisor/usePolling";
import { MinuteBars } from "./MinuteBars";
import { RefreshLine } from "./RefreshLine";

type Tone = "ok" | "warn" | "bad";
const toneClass: Record<Tone, string> = {
  ok: "text-status-ok",
  warn: "text-status-warn",
  bad: "text-status-bad",
};

const panel = "border-line bg-panel rounded-md border p-4";
const th = "text-ink-dim px-2 py-1 text-left text-xs font-normal";
const td = "px-2 py-1 font-mono text-sm";

export function StatsPanel({ poll }: { poll: PollState<EventStats> & { refresh: () => void } }) {
  const s = poll.data;
  return (
    <section aria-labelledby="stats-title" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="stats-title" className="text-lg font-semibold">
          Estadísticas
        </h2>
        <RefreshLine poll={poll} label="estadísticas" />
      </div>
      {s === undefined ? (
        poll.error === null && <p className="text-ink-dim text-sm">Cargando…</p>
      ) : (
        <>
          <Kpis s={s} />
          <div className={panel}>
            <MinuteBars gates={s.gates} />
          </div>
          <GateTable s={s} />
          <DeviceList s={s} />
        </>
      )}
    </section>
  );
}

function Kpis({ s }: { s: EventStats }) {
  const items: { label: string; value: string; tone?: Tone }[] = [
    { label: "Admitidos", value: `${s.tickets.admitted} / ${s.tickets.valid}`, tone: "ok" },
    { label: "Pendientes", value: String(s.tickets.pending) },
    { label: "Check-ins", value: String(s.checkins) },
    { label: "Escaneos", value: String(s.scans.total) },
    {
      label: "Flagged",
      value: String(s.scans.byStatus.FLAGGED),
      ...(s.scans.byStatus.FLAGGED > 0 ? { tone: "bad" as const } : {}),
    },
    {
      label: "Duplicados",
      value: String(s.scans.byStatus.DUPLICATE_LOST),
      ...(s.scans.byStatus.DUPLICATE_LOST > 0 ? { tone: "warn" as const } : {}),
    },
    {
      label: "Rechazados",
      value: String(s.scans.byStatus.REJECTED),
      ...(s.scans.byStatus.REJECTED > 0 ? { tone: "bad" as const } : {}),
    },
    {
      label: "Conflictos abiertos",
      value: String(s.conflicts.open),
      ...(s.conflicts.open > 0 ? { tone: "warn" as const } : {}),
    },
    { label: "Revocados", value: String(s.tickets.revoked) },
  ];
  if (s.capacity.inside !== null) {
    items.push({
      label: "Dentro",
      value:
        s.capacity.event === null
          ? String(s.capacity.inside)
          : `${s.capacity.inside} / ${s.capacity.event}`,
      ...(s.capacity.event !== null && s.capacity.inside >= s.capacity.event
        ? { tone: "bad" as const }
        : {}),
    });
  } else if (s.capacity.event !== null) {
    items.push({ label: "Aforo", value: String(s.capacity.event) });
  }

  return (
    <dl aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
      {items.map((it) => (
        <div key={it.label} className="border-line bg-panel rounded-md border p-3">
          <dt className="text-ink-dim text-xs">{it.label}</dt>
          <dd className={`font-mono text-xl ${it.tone ? toneClass[it.tone] : ""}`}>{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const DIRECTION: Record<"in" | "out", string> = { in: "entrada", out: "salida" };

function GateTable({ s }: { s: EventStats }) {
  return (
    <div className={`${panel} overflow-x-auto`}>
      <table className="w-full">
        <caption className="mb-2 text-left text-sm font-semibold">Por puerta</caption>
        <thead>
          <tr>
            <th scope="col" className={th}>
              Puerta
            </th>
            <th scope="col" className={th}>
              Sentido
            </th>
            <th scope="col" className={`${th} text-right`}>
              Aceptados
            </th>
            <th scope="col" className={`${th} text-right`}>
              Flagged
            </th>
            <th scope="col" className={`${th} text-right`}>
              Duplicados
            </th>
            <th scope="col" className={`${th} text-right`}>
              Rechazados
            </th>
          </tr>
        </thead>
        <tbody>
          {s.gates.length === 0 && (
            <tr>
              <td colSpan={6} className="text-ink-dim px-2 py-1 text-sm">
                Sin puertas.
              </td>
            </tr>
          )}
          {s.gates.map((g) => (
            <tr key={g.gateId} className="border-line border-t">
              <th scope="row" className="px-2 py-1 text-left text-sm font-normal">
                {g.name} <span className="text-ink-dim font-mono text-xs">{g.gateId}</span>
              </th>
              <td className={td}>{g.direction ? DIRECTION[g.direction] : "—"}</td>
              <td className={`${td} text-right`}>{g.accepted}</td>
              <td className={`${td} text-right ${g.flagged > 0 ? toneClass.bad : ""}`}>
                {g.flagged}
              </td>
              <td className={`${td} text-right ${g.duplicateLost > 0 ? toneClass.warn : ""}`}>
                {g.duplicateLost}
              </td>
              <td className={`${td} text-right ${g.rejected > 0 ? toneClass.bad : ""}`}>
                {g.rejected}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DeviceList({ s }: { s: EventStats }) {
  return (
    <div className={panel}>
      <h3 className="mb-2 text-sm font-semibold">Dispositivos</h3>
      {s.devices.length === 0 ? (
        <p className="text-ink-dim text-sm">Ningún dispositivo pareado.</p>
      ) : (
        <ul aria-label="Dispositivos" className="grid gap-2">
          {s.devices.map((d) => (
            <li
              key={d.deviceId}
              className="border-line flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t pt-2 first:border-t-0 first:pt-0"
            >
              <span className="font-mono text-sm">
                {d.deviceId}
                <span className="text-ink-dim"> · {d.gateId ?? "sin puerta"}</span>
              </span>
              <span className="text-ink-dim flex flex-wrap gap-x-4 font-mono text-xs">
                <span className={d.revoked ? toneClass.bad : toneClass.ok}>
                  {d.revoked ? "revocado" : "activo"}
                </span>
                <span>
                  último sync{" "}
                  {d.lastSyncAt === null ? "nunca" : formatClock(Date.parse(d.lastSyncAt), true)}
                </span>
                <span>
                  reloj{" "}
                  {d.clockOffsetMs === null
                    ? "—"
                    : `${d.clockOffsetMs > 0 ? "+" : ""}${d.clockOffsetMs} ms`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
