import { useState, type SubmitEvent } from "react";
import type { GateDb } from "../../gate/db";
import { refreshManifest } from "../../gate/manifest";
import { PAIR_ERROR_TEXT, PairError, pairDevice, type PairInput } from "../../gate/pairing";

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

export function PairForm({ db }: { db: GateDb }) {
  const [values, setValues] = useState<PairInput>({
    baseUrl: "",
    pairingKey: "",
    eventId: "",
    gateId: "",
    name: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    pairDevice(db, values)
      .then(() => refreshManifest(db))
      .catch((err: unknown) => {
        setError(err instanceof PairError ? PAIR_ERROR_TEXT[err.code] : PAIR_ERROR_TEXT.unknown);
      })
      .finally(() => {
        setBusy(false);
      });
  };

  return (
    <form onSubmit={submit} className="border-line bg-panel mt-6 grid gap-4 rounded-md border p-5">
      <p className="text-ink-dim text-sm">
        Parea este dispositivo con una puerta del evento. El token se guarda solo en este navegador.
      </p>
      {FIELDS.map((f) => (
        <div key={f.key} className="grid gap-1 text-sm">
          <label htmlFor={`pair-${f.key}`} className="font-medium">
            {f.label}
          </label>
          <input
            id={`pair-${f.key}`}
            name={f.key}
            type={f.type ?? "text"}
            required={f.required ?? true}
            autoComplete={f.autoComplete}
            aria-describedby={f.hint ? `pair-${f.key}-hint` : undefined}
            value={values[f.key]}
            onChange={(e) => {
              setValues((v) => ({ ...v, [f.key]: e.target.value }));
            }}
            className="border-line bg-surface rounded border px-3 py-2 font-mono"
          />
          {f.hint && (
            <span id={`pair-${f.key}-hint`} className="text-ink-dim text-xs">
              {f.hint}
            </span>
          )}
        </div>
      ))}
      {error && (
        <p role="alert" className="text-status-bad text-sm">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="bg-status-ok text-surface rounded px-4 py-2 font-semibold disabled:opacity-60"
      >
        {busy ? "Pareando…" : "Parear"}
      </button>
    </form>
  );
}
