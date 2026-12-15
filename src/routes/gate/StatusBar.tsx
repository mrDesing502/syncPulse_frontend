import { Ban, CopyX, Flag, Hourglass, RefreshCw, Wifi, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import type { DeviceRow, GateDb } from "../../gate/db";
import { useGateStats, useOnline } from "../../gate/hooks";
import { Card } from "../../components/ui/Card";
import { cn, toneText, type Tone } from "../../components/ui/cn";

function formatTime(iso: string | null): string {
  if (iso === null) return "nunca";
  return new Date(iso).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const chipBorder: Record<Tone, string> = {
  ok: "border-status-ok/40",
  warn: "border-status-warn/40",
  bad: "border-status-bad/40",
};

/** Online/offline, pendientes, último sync y lo que devolvió el servidor (fuente de verdad). */
export function StatusBar({ db, device }: { db: GateDb; device: DeviceRow }) {
  const online = useOnline();
  const stats = useGateStats(db);

  const items: { label: string; value: string; icon: ReactNode; tone?: Tone }[] = [
    {
      label: "Red",
      value: online ? "en línea" : "sin red",
      icon: online ? <Wifi /> : <WifiOff />,
      tone: online ? "ok" : "warn",
    },
    {
      label: "Pendientes",
      value: String(stats?.pending ?? 0),
      icon: <Hourglass />,
      ...(stats && stats.pending > 0 ? { tone: "warn" as const } : {}),
    },
    { label: "Último sync", value: formatTime(device.lastSyncAt), icon: <RefreshCw /> },
    {
      label: "Flagged",
      value: String(stats?.flagged ?? 0),
      icon: <Flag />,
      ...(stats && stats.flagged > 0 ? { tone: "bad" as const } : {}),
    },
    {
      label: "Duplicados",
      value: String(stats?.duplicateLost ?? 0),
      icon: <CopyX />,
      ...(stats && stats.duplicateLost > 0 ? { tone: "warn" as const } : {}),
    },
    {
      label: "Rechazados",
      value: String(stats?.rejected ?? 0),
      icon: <Ban />,
      ...(stats && stats.rejected > 0 ? { tone: "bad" as const } : {}),
    },
  ];

  return (
    <Card as="section" aria-label="Estado de la puerta" className="p-3 sm:p-3">
      <dl className="flex flex-wrap gap-2">
        {items.map((it) => (
          <div
            key={it.label}
            className={cn(
              "bg-panel-2 flex min-h-9 items-center gap-2 rounded-full border px-3 py-1",
              it.tone ? chipBorder[it.tone] : "border-line",
            )}
          >
            <span
              aria-hidden="true"
              className={cn("[&_svg]:size-4", it.tone ? toneText[it.tone] : "text-ink-dim")}
            >
              {it.icon}
            </span>
            <dt className="text-ink-dim text-xs">{it.label}</dt>
            <dd className={cn("font-mono text-sm", it.tone && toneText[it.tone])}>{it.value}</dd>
          </div>
        ))}
      </dl>
      {device.lastError && !device.revoked && (
        <p className="text-status-warn mt-2 font-mono text-xs">{device.lastError}</p>
      )}
    </Card>
  );
}
