import type { DeviceRow, GateDb } from "../../gate/db";
import { useGateStats, useOnline } from "../../gate/hooks";

function formatTime(iso: string | null): string {
  if (iso === null) return "nunca";
  return new Date(iso).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

/** Online/offline, pendientes, último sync y lo que devolvió el servidor (fuente de verdad). */
export function StatusBar({ db, device }: { db: GateDb; device: DeviceRow }) {
  const online = useOnline();
  const stats = useGateStats(db);

  const items: { label: string; value: string; tone?: "ok" | "warn" | "bad" }[] = [
    { label: "Red", value: online ? "en línea" : "sin red", tone: online ? "ok" : "warn" },
    {
      label: "Pendientes",
      value: String(stats?.pending ?? 0),
      ...(stats && stats.pending > 0 ? { tone: "warn" as const } : {}),
    },
    { label: "Último sync", value: formatTime(device.lastSyncAt) },
    {
      label: "Flagged",
      value: String(stats?.flagged ?? 0),
      ...(stats && stats.flagged > 0 ? { tone: "bad" as const } : {}),
    },
    {
      label: "Duplicados",
      value: String(stats?.duplicateLost ?? 0),
      ...(stats && stats.duplicateLost > 0 ? { tone: "warn" as const } : {}),
    },
    {
      label: "Rechazados",
      value: String(stats?.rejected ?? 0),
      ...(stats && stats.rejected > 0 ? { tone: "bad" as const } : {}),
    },
  ];
  const toneClass = { ok: "text-status-ok", warn: "text-status-warn", bad: "text-status-bad" };

  return (
    <section
      aria-label="Estado de la puerta"
      className="border-line bg-panel rounded-md border p-3"
    >
      <dl className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {items.map((it) => (
          <div key={it.label}>
            <dt className="text-ink-dim text-xs">{it.label}</dt>
            <dd className={`font-mono text-sm ${it.tone ? toneClass[it.tone] : ""}`}>{it.value}</dd>
          </div>
        ))}
      </dl>
      {device.lastError && !device.revoked && (
        <p className="text-status-warn mt-2 font-mono text-xs">{device.lastError}</p>
      )}
    </section>
  );
}
