import { LockKeyhole } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { cardClasses } from "../../components/ui/Card";
import { TextField } from "../../components/ui/TextField";
import type { SupervisorSession } from "../../supervisor/session";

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
      className={`${cardClasses} mx-auto grid max-w-md gap-4 p-4 sm:p-6`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-lg"
        >
          <LockKeyhole className="size-5" />
        </span>
        <p className="text-ink-dim text-sm">
          Introduce la clave de supervisor y el evento que quieres vigilar.
        </p>
      </div>
      {notice && (
        <Alert tone="bad" role="alert">
          {notice}
        </Alert>
      )}
      <TextField
        label="Clave de supervisor"
        type="password"
        autoComplete="off"
        value={adminKey}
        onChange={(e) => {
          setAdminKey(e.target.value);
        }}
      />
      <TextField
        label="Evento"
        value={eventId}
        maxLength={128}
        placeholder="evt-congreso-2026"
        onChange={(e) => {
          setEventId(e.target.value);
        }}
      />
      <p className="text-ink-dim text-xs">
        La clave solo se guarda en esta pestaña (sessionStorage) y se borra al salir.
      </p>
      <Button type="submit" variant="primary" size="lg" disabled={!ready}>
        Entrar
      </Button>
    </form>
  );
}
