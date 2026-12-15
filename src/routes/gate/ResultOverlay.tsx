import {
  Ban,
  CircleCheck,
  CircleHelp,
  MapPinOff,
  QrCode,
  Repeat2,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { VERDICT_UI } from "../../gate/feedback";
import type { ScanOutcome } from "../../gate/scan";
import type { Verdict } from "../../gate/verdict";

export const RESULT_MS = 2_000;

const BG = { ok: "bg-status-ok", warn: "bg-status-warn", bad: "bg-status-bad" } as const;

const ICON: Record<Verdict, LucideIcon> = {
  OK: CircleCheck,
  YA_ESCANEADO: Repeat2,
  DESCONOCIDO: CircleHelp,
  REVOCADO: Ban,
  OTRA_ZONA: MapPinOff,
  QR_INVALIDO: QrCode,
};

/** Resultado a pantalla completa (color + icono + texto); se cierra al tocar, con Escape o a los 2 s. */
export function ResultOverlay({ outcome, onClose }: { outcome: ScanOutcome; onClose: () => void }) {
  const ui = VERDICT_UI[outcome.verdict];
  const Icon = ICON[outcome.verdict];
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
      className={`${BG[ui.tone]} text-surface animate-pop fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-4 p-6 text-center`}
    >
      <Icon aria-hidden="true" className="size-28 sm:size-36" strokeWidth={2.25} />
      <span role="alert" className="text-5xl font-bold tracking-tight sm:text-7xl">
        {ui.title}
      </span>
      <span className="text-lg font-medium">{ui.hint}</span>
      {outcome.ticketId && (
        <span className="bg-surface/15 rounded-full px-4 py-1 font-mono text-base">
          {outcome.ticketId}
        </span>
      )}
      <span className="mt-6 text-sm font-medium">Toca para seguir</span>
    </button>
  );
}
