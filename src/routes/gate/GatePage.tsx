import { useCallback, useState } from "react";
import { db as defaultDb, type DeviceRow, type GateDb } from "../../gate/db";
import { playFeedback, VERDICT_UI } from "../../gate/feedback";
import { requestSync, useDevice, useGateRunner, useGateStats } from "../../gate/hooks";
import { refreshManifest } from "../../gate/manifest";
import { unpairDevice } from "../../gate/pairing";
import { NotReadyError, processScan, type ScanOutcome } from "../../gate/scan";
import { PairForm } from "./PairForm";
import { ResultOverlay } from "./ResultOverlay";
import { ScanPanel } from "./ScanPanel";
import { StatusBar } from "./StatusBar";

export function GatePage({ db = defaultDb }: { db?: GateDb }) {
  const device = useDevice(db);
  useGateRunner(db, device?.deviceId, device?.revoked ?? false);

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Puerta</h1>
      {device === undefined ? (
        <p className="text-ink-dim mt-2 text-sm">Cargando…</p>
      ) : device === null ? (
        <PairForm db={db} />
      ) : (
        <PairedGate db={db} device={device} />
      )}
    </>
  );
}

function PairedGate({ db, device }: { db: GateDb; device: DeviceRow }) {
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const stats = useGateStats(db);
  const ready = device.publicKey !== null && !device.revoked;

  const onCode = useCallback(
    (text: string) => {
      setScanError(null);
      processScan(db, text).then(
        (out) => {
          setOutcome(out);
          playFeedback(VERDICT_UI[out.verdict].tone);
          if (out.scanId !== null) requestSync(db);
        },
        (err: unknown) => {
          setScanError(err instanceof NotReadyError ? err.message : "Error al guardar el escaneo");
        },
      );
    },
    [db],
  );
  const close = useCallback(() => {
    setOutcome(null);
  }, []);

  const unpair = () => {
    const pending = stats?.pending ?? 0;
    const msg =
      pending > 0
        ? `Hay ${pending} escaneos sin sincronizar que se perderán. ¿Desparear de todos modos?`
        : "¿Desparear este dispositivo? Se borrarán el token y los datos locales.";
    if (window.confirm(msg)) void unpairDevice(db);
  };

  return (
    <div className="mt-4 grid gap-4">
      <p className="text-ink-dim font-mono text-sm">
        {device.name} · {device.eventId} · {device.gateId}
        {device.gate?.zone ? ` · zona ${device.gate.zone}` : ""}
        {device.policy ? ` · ${device.policy}` : ""}
      </p>

      {device.revoked && (
        <p role="alert" className="border-status-bad text-status-bad rounded-md border p-3 text-sm">
          Dispositivo revocado por el servidor: el sync está detenido. Desparea y vuelve a parear.
        </p>
      )}
      {!device.revoked && device.publicKey === null && (
        <div className="border-status-warn text-status-warn flex items-center justify-between gap-3 rounded-md border p-3 text-sm">
          <span>Falta el manifiesto: hace falta red para la primera descarga.</span>
          <button
            type="button"
            onClick={() => void refreshManifest(db)}
            className="border-line text-ink rounded border px-3 py-1"
          >
            Reintentar
          </button>
        </div>
      )}

      <StatusBar db={db} device={device} />
      <ScanPanel onCode={onCode} paused={outcome !== null} disabled={!ready} />
      {scanError && (
        <p role="alert" className="text-status-bad text-sm">
          {scanError}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={device.revoked}
          onClick={() => {
            requestSync(db);
          }}
          className="border-line rounded border px-4 py-2 text-sm disabled:opacity-60"
        >
          Sincronizar ahora
        </button>
        <button
          type="button"
          onClick={unpair}
          className="border-status-bad text-status-bad rounded border px-4 py-2 text-sm"
        >
          Desparear
        </button>
      </div>

      {outcome && <ResultOverlay outcome={outcome} onClose={close} />}
    </div>
  );
}
