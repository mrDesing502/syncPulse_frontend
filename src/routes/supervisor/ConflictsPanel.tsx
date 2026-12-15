import { Check, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { fieldClasses } from "../../components/ui/TextField";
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
    <section
      aria-labelledby="conflicts-title"
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4"
    >
      <div className="grid gap-1">
        <h2 id="conflicts-title" className="text-lg font-semibold">
          Conflictos abiertos{list ? ` (${list.length})` : ""}
        </h2>
        <RefreshLine poll={poll} label="conflictos" />
      </div>
      <div role="status">{feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}</div>
      {list === undefined ? (
        poll.error === null && <p className="text-ink-dim text-sm">Cargando…</p>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ShieldCheck />}
            title="No hay conflictos abiertos."
            description="Cuando dos puertas choquen o un boleto cambie tras escanearse, aparecerá aquí."
          />
        </Card>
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
    <li aria-label={`Conflicto ${c.ticketId}`}>
      <Card className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-sm font-medium">{c.ticketId}</span>
          <Badge tone="warn">{KIND[c.kind]}</Badge>
        </div>
        <p className="text-ink-dim text-xs">
          Abierto a las {formatClock(Date.parse(c.createdAt), true)}
        </p>
        {c.scans.length > 0 && (
          <ul className="bg-surface text-ink-dim grid gap-1 rounded-lg p-3 font-mono text-xs">
            {c.scans.map((s) => (
              <li key={s.scanId} className="break-words">
                {formatClock(Date.parse(s.scannedAt), true)} · {s.gateId} · {s.deviceId} ·{" "}
                {s.status}
              </li>
            ))}
          </ul>
        )}
        <div className="grid gap-1.5">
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
            className={`${fieldClasses} min-h-0 py-2`}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="primary"
            disabled={busy}
            onClick={() => {
              send("approve");
            }}
          >
            <Check aria-hidden="true" />
            Aprobar
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              send("deny");
            }}
          >
            <X aria-hidden="true" />
            Denegar
          </Button>
        </div>
      </Card>
    </li>
  );
}
