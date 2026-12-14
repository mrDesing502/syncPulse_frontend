import { useEffect, useRef } from "react";
import { VERDICT_UI } from "../../gate/feedback";
import type { ScanOutcome } from "../../gate/scan";

export const RESULT_MS = 2_000;

const BG = { ok: "bg-status-ok", warn: "bg-status-warn", bad: "bg-status-bad" } as const;

/** Resultado a pantalla completa; se cierra al tocar, con Escape o a los 2 s. */
export function ResultOverlay({ outcome, onClose }: { outcome: ScanOutcome; onClose: () => void }) {
  const ui = VERDICT_UI[outcome.verdict];
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    ref.current?.focus();
    const t = setTimeout(onClose, RESULT_MS);
    return () => {
      clearTimeout(t);
    };
  }, [onClose]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      className={`${BG[ui.tone]} text-surface fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 p-6 text-center`}
    >
      <span role="alert" className="text-5xl font-bold tracking-tight sm:text-7xl">
        {ui.title}
      </span>
      <span className="text-lg font-medium">{ui.hint}</span>
      {outcome.ticketId && <span className="font-mono text-base">{outcome.ticketId}</span>}
      <span className="mt-6 text-sm opacity-80">Toca para seguir</span>
    </button>
  );
}
