import {
  Ban,
  CopyX,
  DoorOpen,
  Flag,
  Gauge,
  Hourglass,
  ScanLine,
  ShieldAlert,
  Ticket,
  TicketCheck,
  TicketX,
  UserCheck,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "../../components/ui/Badge";
import { Card, CardHeader } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { KpiCard } from "../../components/ui/KpiCard";
import { cn, toneText, type Tone } from "../../components/ui/cn";
import type { EventStats } from "../../shared";
import { formatClock } from "../../supervisor/chart";
import type { PollState } from "../../supervisor/usePolling";
import { MinuteBars } from "./MinuteBars";
import { RefreshLine } from "./RefreshLine";

const th = "text-ink-dim bg-panel-2 sticky top-0 z-10 px-3 py-2 text-left text-xs font-medium";
const td = "px-3 py-2 font-mono text-sm tabular-nums";

export function StatsPanel({ poll }: { poll: PollState<EventStats> & { refresh: () => void } }) {
  const s = poll.data;
  return (
    <section aria-labelledby="stats-title" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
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
          <Card>
            <MinuteBars gates={s.gates} />
          </Card>
          <GateTable s={s} />
          <DeviceList s={s} />
        </>
      )}
    </section>
  );
}

function Kpis({ s }: { s: EventStats }) {
  const items: { label: string; value: string; tone?: Tone; icon: ReactNode }[] = [
    {
      icon: <UserCheck />,
      label: "Admitidos",
      value: `${s.tickets.admitted} / ${s.tickets.valid}`,
      tone: "ok",
    },
    { icon: <Hourglass />, label: "Pendientes", value: String(s.tickets.pending) },
    { icon: <TicketCheck />, label: "Check-ins", value: String(s.checkins) },
    { icon: <ScanLine />, label: "Escaneos", value: String(s.scans.total) },
    {
      icon: <Flag />,
      label: "Flagged",
      value: String(s.scans.byStatus.FLAGGED),
      ...(s.scans.byStatus.FLAGGED > 0 ? { tone: "bad" as const } : {}),
    },
    {
      icon: <CopyX />,
      label: "Duplicados",
      value: String(s.scans.byStatus.DUPLICATE_LOST),
      ...(s.scans.byStatus.DUPLICATE_LOST > 0 ? { tone: "warn" as const } : {}),
    },
    {
      icon: <Ban />,
      label: "Rechazados",
      value: String(s.scans.byStatus.REJECTED),
      ...(s.scans.byStatus.REJECTED > 0 ? { tone: "bad" as const } : {}),
    },
    {
      icon: <ShieldAlert />,
      label: "Conflictos abiertos",
      value: String(s.conflicts.open),
      ...(s.conflicts.open > 0 ? { tone: "warn" as const } : {}),
    },
    { icon: <TicketX />, label: "Revocados", value: String(s.tickets.revoked) },
  ];
  if (s.capacity.inside !== null) {
    items.push({
      icon: <Users />,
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
    items.push({ icon: <Gauge />, label: "Aforo", value: String(s.capacity.event) });
  }

  return (
    <dl aria-label="Indicadores" className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
      {items.map((it) => (
        <KpiCard key={it.label} label={it.label} value={it.value} tone={it.tone} icon={it.icon} />
      ))}
    </dl>
  );
}

const DIRECTION: Record<"in" | "out", string> = { in: "entrada", out: "salida" };

function GateTable({ s }: { s: EventStats }) {
  return (
    <Card className="p-0 sm:p-0">
      <div className="max-h-96 overflow-auto">
        <table className="w-full">
          <caption className="text-left text-base font-semibold px-4 py-3 sm:px-5">
            <span className="inline-flex items-center gap-2">
              <DoorOpen aria-hidden="true" className="text-accent size-5" />
              Por puerta
            </span>
          </caption>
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
                <td colSpan={6}>
                  <EmptyState
                    icon={<DoorOpen />}
                    title="Sin puertas."
                    description="Aún no hay puertas configuradas para este evento."
                  />
                </td>
              </tr>
            )}
            {s.gates.map((g) => (
              <tr key={g.gateId} className="border-line hover:bg-panel-2/60 border-t">
                <th scope="row" className="px-3 py-2 text-left text-sm font-normal">
                  {g.name} <span className="text-ink-dim font-mono text-xs">{g.gateId}</span>
                </th>
                <td className={td}>{g.direction ? DIRECTION[g.direction] : "—"}</td>
                <td className={`${td} text-right`}>{g.accepted}</td>
                <td className={cn(td, "text-right", g.flagged > 0 && toneText.bad)}>{g.flagged}</td>
                <td className={cn(td, "text-right", g.duplicateLost > 0 && toneText.warn)}>
                  {g.duplicateLost}
                </td>
                <td className={cn(td, "text-right", g.rejected > 0 && toneText.bad)}>
                  {g.rejected}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function DeviceList({ s }: { s: EventStats }) {
  return (
    <Card>
      <CardHeader title="Dispositivos" level={3} icon={<Ticket />} />
      {s.devices.length === 0 ? (
        <p className="text-ink-dim text-sm">Ningún dispositivo pareado.</p>
      ) : (
        <ul aria-label="Dispositivos" className="grid gap-2">
          {s.devices.map((d) => (
            <li
              key={d.deviceId}
              className="border-line flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t pt-2 first:border-t-0 first:pt-0"
            >
              <span className="font-mono text-sm">
                {d.deviceId}
                <span className="text-ink-dim"> · {d.gateId ?? "sin puerta"}</span>
              </span>
              <span className="text-ink-dim flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs">
                <Badge tone={d.revoked ? "bad" : "ok"}>{d.revoked ? "revocado" : "activo"}</Badge>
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
    </Card>
  );
}
