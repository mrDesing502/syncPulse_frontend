import { useState, type SubmitEvent } from "react";
import type { SupervisorSession } from "../../supervisor/session";

const input =
  "border-line bg-surface text-ink mt-1 w-full rounded border px-3 py-2 font-mono text-sm";

export function AccessForm({
  onSubmit,
  notice,
}: {
  onSubmit: (s: SupervisorSession) => void;
  notice: string | null;
}) {
  const [adminKey, setAdminKey] = useState("");
  const [eventId, setEventId] = useState("");
  const ready = adminKey.trim() !== "" && eventId.trim() !== "";

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ready) return;
    onSubmit({ adminKey: adminKey.trim(), eventId: eventId.trim() });
  };

  return (
    <form
      onSubmit={submit}
      aria-label="Acceso de supervisor"
      className="border-line bg-panel mt-4 grid max-w-md gap-4 rounded-md border p-4"
    >
      {notice && (
        <p role="alert" className="border-status-bad text-status-bad rounded-md border p-3 text-sm">
          {notice}
        </p>
      )}
      <label className="text-sm">
        Clave de supervisor
        <input
          type="password"
          autoComplete="off"
          value={adminKey}
          onChange={(e) => {
            setAdminKey(e.target.value);
          }}
          className={input}
        />
      </label>
      <label className="text-sm">
        Evento
        <input
          value={eventId}
          maxLength={128}
          placeholder="evt-congreso-2026"
          onChange={(e) => {
            setEventId(e.target.value);
          }}
          className={input}
        />
      </label>
      <p className="text-ink-dim text-xs">
        La clave solo se guarda en esta pestaña (sessionStorage) y se borra al salir.
      </p>
      <button
        type="submit"
        disabled={!ready}
        className="bg-status-ok text-surface rounded px-4 py-2 text-sm font-semibold disabled:opacity-60"
      >
        Entrar
      </button>
    </form>
  );
}
