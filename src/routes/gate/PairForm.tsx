import { Link2 } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { cardClasses } from "../../components/ui/Card";
import { TextField } from "../../components/ui/TextField";
import type { GateDb } from "../../gate/db";
import { refreshManifest } from "../../gate/manifest";
import {
  PAIR_ERROR_TEXT,
  PairError,
  pairDevice,
  type PairErrorCode,
  type PairInput,
} from "../../gate/pairing";

const FIELDS: {
  key: keyof PairInput;
  label: string;
  hint?: string;
  type?: string;
  required?: boolean;
  autoComplete?: string;
}[] = [
  {
    key: "baseUrl",
    label: "URL base de la API",
    hint: "Vacía = este mismo servidor",
    type: "url",
    required: false,
    autoComplete: "url",
  },
  { key: "pairingKey", label: "Clave de pareo", type: "password", autoComplete: "off" },
  { key: "eventId", label: "Evento", hint: "Ej. evt-congreso-2026", autoComplete: "off" },
  { key: "gateId", label: "Puerta", hint: "Ej. gate-a", autoComplete: "off" },
  { key: "name", label: "Nombre del dispositivo", hint: "Ej. Tablet entrada norte" },
];

/** Errores que se pueden atribuir a un campo concreto; el resto va en el aviso del formulario. */
const FIELD_ERROR: Partial<Record<PairErrorCode, keyof PairInput>> = {
  bad_url: "baseUrl",
  invalid_pairing_key: "pairingKey",
  event_not_found: "eventId",
  gate_not_found: "gateId",
};

export function PairForm({ db }: { db: GateDb }) {
  const [values, setValues] = useState<PairInput>({
    baseUrl: "",
    pairingKey: "",
    eventId: "",
    gateId: "",
    name: "",
  });
  const [error, setError] = useState<{ code: PairErrorCode; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    pairDevice(db, values)
      .then(() => refreshManifest(db))
      .catch((err: unknown) => {
        const code = err instanceof PairError ? err.code : "unknown";
        setError({ code, text: PAIR_ERROR_TEXT[code] });
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const errorField = error ? FIELD_ERROR[error.code] : undefined;

  return (
    <form onSubmit={submit} className={`${cardClasses} mx-auto grid max-w-lg gap-4 p-4 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="bg-accent/10 text-accent grid size-10 shrink-0 place-items-center rounded-lg"
        >
          <Link2 className="size-5" />
        </span>
        <p className="text-ink-dim text-sm">
          Parea este dispositivo con una puerta del evento. El token se guarda solo en este
          navegador.
        </p>
      </div>
      {FIELDS.map((f) => (
        <TextField
          key={f.key}
          label={f.label}
          hint={f.hint}
          error={errorField === f.key ? error?.text : null}
          name={f.key}
          type={f.type ?? "text"}
          required={f.required ?? true}
          autoComplete={f.autoComplete}
          value={values[f.key]}
          onChange={(e) => {
            setValues((v) => ({ ...v, [f.key]: e.target.value }));
          }}
        />
      ))}
      {error && !errorField && (
        <Alert tone="bad" role="alert">
          {error.text}
        </Alert>
      )}
      <Button type="submit" variant="primary" size="lg" disabled={busy}>
        {busy ? "Pareando…" : "Parear"}
      </Button>
    </form>
  );
}
