import type { GateStats } from "../shared";

const MINUTE = 60_000;

export interface MinuteBar {
  /** Inicio del minuto en ms. */
  at: number;
  count: number;
}

/**
 * Suma los ingresos por minuto de todas las puertas y rellena con ceros los minutos sin
 * actividad. Devuelve como mucho `maxMinutes` barras, terminando en el último minuto con datos.
 */
export function minuteSeries(gates: readonly GateStats[], maxMinutes = 60): MinuteBar[] {
  const totals = new Map<number, number>();
  for (const g of gates) {
    for (const m of g.perMinute) {
      const t = Date.parse(m.minute);
      if (Number.isNaN(t)) continue;
      const at = Math.floor(t / MINUTE) * MINUTE;
      totals.set(at, (totals.get(at) ?? 0) + m.count);
    }
  }
  if (totals.size === 0) return [];
  const keys = [...totals.keys()];
  const last = Math.max(...keys);
  const first = Math.max(Math.min(...keys), last - (maxMinutes - 1) * MINUTE);
  const out: MinuteBar[] = [];
  for (let at = first; at <= last; at += MINUTE) out.push({ at, count: totals.get(at) ?? 0 });
  return out;
}

export function formatClock(ms: number, withSeconds = false): string {
  return new Date(ms).toLocaleTimeString("es", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
  });
}
