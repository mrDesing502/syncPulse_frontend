import { RefreshCw, Unlink, Cpu } from "lucide-react";
import { useCallback, useState } from "react";
import { db as defaultDb, type DeviceRow, type GateDb } from "../../gate/db";
import { playFeedback, VERDICT_UI } from "../../gate/feedback";
import { requestSync, useDevice, useGateRunner, useGateStats } from "../../gate/hooks";
import { refreshManifest } from "../../gate/manifest";
import { unpairDevice } from "../../gate/pairing";
import { NotReadyError, processScan, type ScanOutcome } from "../../gate/scan";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { PageHeader } from "../../components/ui/PageHeader";
import { PairForm } from "./PairForm";
import { ResultOverlay } from "./ResultOverlay";
import { ScanPanel } from "./ScanPanel";
import { StatusBar } from "./StatusBar";

export function GatePage({ db = defaultDb }: { db?: GateDb }) {
  const device = useDevice(db);
  useGateRunner(db, device?.deviceId, device?.revoked ?? false);

  return (
    <>
      <PageHeader title="Puerta" description="Escanea los QR de entrada, con o sin red." />
      {device === undefined ? (
        <p className="text-ink-dim text-sm">Cargando…</p>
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
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
      <div className="grid gap-4 lg:order-2">
        <Card as="section" aria-label="Dispositivo" className="grid gap-2">
          <div className="text-ink-dim flex items-center gap-2 text-xs">
            <Cpu aria-hidden="true" className="size-4" />
            Dispositivo pareado
          </div>
          <p className="text-ink font-mono text-sm break-words">
            {device.name} · {device.eventId} · {device.gateId}
            {device.gate?.zone ? ` · zona ${device.gate.zone}` : ""}
            {device.policy ? ` · ${device.policy}` : ""}
          </p>
        </Card>

        {device.revoked && (
          <Alert tone="bad" role="alert">
            Dispositivo revocado por el servidor: el sync está detenido. Desparea y vuelve a parear.
          </Alert>
        )}
        {!device.revoked && device.publicKey === null && (
          <Alert
            tone="warn"
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  void refreshManifest(db);
                }}
              >
                Reintentar
              </Button>
            }
          >
            Falta el manifiesto: hace falta red para la primera descarga.
          </Alert>
        )}

        <StatusBar db={db} device={device} />
      </div>

      <div className="grid gap-4 lg:order-1">
        <ScanPanel onCode={onCode} paused={outcome !== null} disabled={!ready} />
        {scanError && (
          <Alert tone="bad" role="alert">
            {scanError}
          </Alert>
        )}

        <div className="border-line bg-surface/95 sticky bottom-[4.5rem] z-20 grid grid-cols-2 gap-3 rounded-xl border p-2 lg:static lg:border-0 lg:bg-transparent lg:p-0">
          <Button
            size="lg"
            disabled={device.revoked}
            onClick={() => {
              requestSync(db);
            }}
          >
            <RefreshCw aria-hidden="true" />
            Sincronizar ahora
          </Button>
          <Button variant="danger" size="lg" onClick={unpair}>
            <Unlink aria-hidden="true" />
            Desparear
          </Button>
        </div>
      </div>

      {outcome && <ResultOverlay outcome={outcome} onClose={close} />}
    </div>
  );
}
