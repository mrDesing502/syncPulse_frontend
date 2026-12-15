import { ChartColumn } from "lucide-react";
import { useId } from "react";
import { CardHeader } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import type { GateStats } from "../../shared";
import { formatClock, minuteSeries } from "../../supervisor/chart";

const W = 600;
const H = 160;
const PAD_TOP = 8;
const PAD_BOTTOM = 18;
const PAD_LEFT = 28;

/** Barras de ingresos por minuto (todas las puertas), SVG propio y accesible. */
export function MinuteBars({ gates }: { gates: readonly GateStats[] }) {
  const titleId = useId();
  const descId = useId();
  const bars = minuteSeries(gates);

  if (bars.length === 0) {
    return (
      <>
        <CardHeader title="Ingresos por minuto" level={3} icon={<ChartColumn />} />
        <EmptyState
          className="py-6"
          icon={<ChartColumn />}
          title="Aún no hay ingresos."
          description="El gráfico aparece con el primer escaneo aceptado."
        />
      </>
    );
  }

  const max = Math.max(1, ...bars.map((b) => b.count));
  const total = bars.reduce((a, b) => a + b.count, 0);
  const peak = bars.reduce((a, b) => (b.count > a.count ? b : a));
  const first = bars[0];
  const last = bars[bars.length - 1];
  const plotW = W - PAD_LEFT;
  const plotH = H - PAD_TOP - PAD_BOTTOM;
  const step = plotW / bars.length;
  const barW = Math.max(1, step * 0.8);
  const from = first ? formatClock(first.at) : "";
  const to = last ? formatClock(last.at) : "";

  return (
    <>
      <CardHeader title="Ingresos por minuto" level={3} icon={<ChartColumn />} hideTitle />
      <svg
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full"
      >
        <title id={titleId}>Ingresos por minuto</title>
        <desc id={descId}>
          {`De ${from} a ${to}: ${total} ingresos en ${bars.length} minutos; pico de ${peak.count} a las ${formatClock(peak.at)}.`}
        </desc>
        <line
          x1={PAD_LEFT}
          x2={W}
          y1={H - PAD_BOTTOM}
          y2={H - PAD_BOTTOM}
          className="stroke-line"
        />
        <text
          x={PAD_LEFT - 4}
          y={PAD_TOP + 8}
          textAnchor="end"
          className="fill-ink-dim text-[10px]"
        >
          {max}
        </text>
        <text
          x={PAD_LEFT - 4}
          y={H - PAD_BOTTOM}
          textAnchor="end"
          className="fill-ink-dim text-[10px]"
        >
          0
        </text>
        {bars.map((b, i) => {
          const h = (b.count / max) * plotH;
          return (
            <rect
              key={b.at}
              x={PAD_LEFT + i * step + (step - barW) / 2}
              y={H - PAD_BOTTOM - h}
              width={barW}
              height={h}
              rx={1}
              className="fill-accent"
            >
              <title>{`${formatClock(b.at)}: ${b.count}`}</title>
            </rect>
          );
        })}
        <text x={PAD_LEFT} y={H - 4} className="fill-ink-dim text-[10px]">
          {from}
        </text>
        <text x={W} y={H - 4} textAnchor="end" className="fill-ink-dim text-[10px]">
          {to}
        </text>
      </svg>
    </>
  );
}
