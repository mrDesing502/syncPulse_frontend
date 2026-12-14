import { useState } from "react";
import type { Conflict, ConflictKind, ResolveConflictRequest } from "../../shared";
import {
  describeError,
  isGoneConflict,
  isUnauthorized,
  resolveConflict,
} from "../../supervisor/api";
import { formatClock } from "../../supervisor/chart";
import type { SupervisorSession } from "../../supervisor/session";
import type { PollState } from "../../supervisor/usePolling";
import { RefreshLine } from "./RefreshLine";

const KIND: Record<ConflictKind, string> = {
  duplicate_gate: "Doble entrada en puertas distintas",
  revoked_late: "Boleto revocado tras el escaneo",
  out_of_order: "Escaneos fuera de orden",
  over_capacity: "Aforo superado",
};

type Feedback = { tone: "ok" | "warn" | "bad"; text: string };
const toneClass = { ok: "text-status-ok", warn: "text-status-warn", bad: "text-status-bad" };

export function ConflictsPanel({
  session,
  poll,
  onUnauthorized,
}: {
  session: SupervisorSession;
  poll: PollState<Conflict[]> & { refresh: () => void };
  onUnauthorized: () => void;
}) {
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const list = poll.data;

  const resolve = async (c: Conflict, body: ResolveConflictRequest) => {
    setBusyId(c.id);
    setFeedback(null);
    try {
      await resolveConflict(session, c.id, body);
      setFeedback({
        tone: "ok",
        text: `Conflicto de ${c.ticketId} ${body.decision === "approve" ? "aprobado" : "denegado"}.`,
      });
      poll.refresh();
    } catch (err) {
      if (isUnauthorized(err)) {
        onUnauthorized();
        return;
      }
      setFeedback({
        tone: isGoneConflict(err) ? "warn" : "bad",
        text: `${c.ticketId}: ${describeError(err)}`,
      });
      if (isGoneConflict(err)) poll.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="conflicts-title" className="grid gap-4">
      <div className="grid gap-1">
        <h2 id="conflicts-title" className="text-lg font-semibold">
          Conflictos abiertos{list ? ` (${list.length})` : ""}
        </h2>
        <RefreshLine poll={poll} label="conflictos" />
      </div>
      <p role="status" className={`text-sm ${feedback ? toneClass[feedback.tone] : ""}`}>
        {feedback?.text}
      </p>
      {list === undefined ? (
        poll.error === null && <p className="text-ink-dim text-sm">Cargando…</p>
      ) : list.length === 0 ? (
        <p className="text-ink-dim text-sm">No hay conflictos abiertos.</p>
      ) : (
        <ul className="grid gap-3">
          {list.map((c) => (
            <ConflictCard
              key={c.id}
              conflict={c}
              busy={busyId === c.id}
              onResolve={(body) => void resolve(c, body)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ConflictCard({
  conflict: c,
  busy,
  onResolve,
}: {
  conflict: Conflict;
  busy: boolean;
  onResolve: (body: ResolveConflictRequest) => void;
}) {
  const [note, setNote] = useState("");
  const noteId = `note-${c.id}`;
  const send = (decision: ResolveConflictRequest["decision"]) => {
    const trimmed = note.trim();
    onResolve(trimmed === "" ? { decision } : { decision, note: trimmed });
  };

  return (
    <li
      aria-label={`Conflicto ${c.ticketId}`}
      className="border-line bg-panel grid gap-3 rounded-md border p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-sm">{c.ticketId}</span>
        <span className="text-status-warn text-sm">{KIND[c.kind]}</span>
      </div>
      <p className="text-ink-dim text-xs">
        Abierto a las {formatClock(Date.parse(c.createdAt), true)}
      </p>
      {c.scans.length > 0 && (
        <ul className="text-ink-dim grid gap-1 font-mono text-xs">
          {c.scans.map((s) => (
            <li key={s.scanId}>
              {formatClock(Date.parse(s.scannedAt), true)} · {s.gateId} · {s.deviceId} · {s.status}
            </li>
          ))}
        </ul>
      )}
      <label htmlFor={noteId} className="text-sm">
        Nota (opcional)
      </label>
      <textarea
        id={noteId}
        value={note}
        maxLength={500}
        rows={2}
        onChange={(e) => {
          setNote(e.target.value);
        }}
        className="border-line bg-surface text-ink -mt-2 rounded border px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            send("approve");
          }}
          className="border-status-ok text-status-ok rounded border px-4 py-2 text-sm disabled:opacity-60"
        >
          Aprobar
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            send("deny");
          }}
          className="border-status-bad text-status-bad rounded border px-4 py-2 text-sm disabled:opacity-60"
        >
          Denegar
        </button>
      </div>
    </li>
  );
}
