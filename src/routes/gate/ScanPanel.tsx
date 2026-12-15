import { Camera, CameraOff, ClipboardPaste } from "lucide-react";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { cardClasses } from "../../components/ui/Card";
import { fieldClasses } from "../../components/ui/TextField";
import { startScanner, type ScannerHandle } from "../../gate/camera";

/** Ignora el mismo QR leído de nuevo por la cámara durante este tiempo. */
const SAME_CODE_MS = 3_000;

/** Cámara (BarcodeDetector o zxing) + campo «pegar QR». `paused` mientras se muestra un resultado. */
export function ScanPanel({
  onCode,
  paused,
  disabled,
}: {
  onCode: (text: string) => void;
  paused: boolean;
  disabled: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const handleRef = useRef<ScannerHandle | null>(null);
  const lastRef = useRef<{ text: string; at: number } | null>(null);
  const pausedRef = useRef(paused);
  const onCodeRef = useRef(onCode);
  const [camera, setCamera] = useState<"off" | "starting" | "on">("off");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");

  useEffect(() => {
    pausedRef.current = paused;
    onCodeRef.current = onCode;
  });

  useEffect(
    () => () => {
      handleRef.current?.stop();
    },
    [],
  );

  const stopCamera = () => {
    handleRef.current?.stop();
    handleRef.current = null;
    setCamera("off");
  };

  const startCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    setCamera("starting");
    setCameraError(null);
    startScanner(video, (text) => {
      if (pausedRef.current) return;
      const now = Date.now();
      const last = lastRef.current;
      if (last && last.text === text && now - last.at < SAME_CODE_MS) return;
      lastRef.current = { text, at: now };
      onCodeRef.current(text);
    }).then(
      (handle) => {
        handleRef.current = handle;
        setCamera("on");
      },
      () => {
        setCamera("off");
        setCameraError("No se pudo abrir la cámara. Revisa el permiso o pega el QR.");
      },
    );
  };

  const submit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const text = pasted.trim();
    if (text === "") return;
    setPasted("");
    onCode(text);
  };

  return (
    <section aria-label="Escáner" className="grid gap-4">
      <div className="border-line bg-panel rounded-card shadow-card overflow-hidden border">
        <div className="relative aspect-[4/3] w-full bg-black sm:aspect-video">
          <video
            ref={videoRef}
            muted
            playsInline
            aria-label="Vista de la cámara"
            className={`absolute inset-0 size-full object-cover ${camera === "off" ? "hidden" : ""}`}
          />
          {camera === "off" && (
            <div className="text-ink-dim absolute inset-0 grid place-items-center">
              <CameraOff aria-hidden="true" className="size-12" />
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-items-center"
          >
            <div className="relative aspect-square w-3/5 max-w-64">
              <span className="border-accent absolute top-0 left-0 size-8 rounded-tl-xl border-t-4 border-l-4" />
              <span className="border-accent absolute top-0 right-0 size-8 rounded-tr-xl border-t-4 border-r-4" />
              <span className="border-accent absolute bottom-0 left-0 size-8 rounded-bl-xl border-b-4 border-l-4" />
              <span className="border-accent absolute right-0 bottom-0 size-8 rounded-br-xl border-r-4 border-b-4" />
              {camera === "on" && (
                <span className="bg-accent/80 animate-scan absolute inset-x-2 h-0.5 rounded-full" />
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
          <span className="text-ink-dim text-sm" aria-live="polite">
            {camera === "on"
              ? "Apunta al QR"
              : camera === "starting"
                ? "Abriendo cámara…"
                : "Cámara apagada"}
          </span>
          <Button
            variant={camera === "off" ? "primary" : "secondary"}
            size="lg"
            disabled={disabled || camera === "starting"}
            onClick={camera === "off" ? startCamera : stopCamera}
            className="max-sm:w-full"
          >
            {camera === "off" ? <Camera aria-hidden="true" /> : <CameraOff aria-hidden="true" />}
            {camera === "off" ? "Abrir cámara" : "Cerrar cámara"}
          </Button>
        </div>
        {cameraError && (
          <div className="px-3 pb-3 sm:px-4 sm:pb-4">
            <Alert tone="warn">{cameraError}</Alert>
          </div>
        )}
      </div>

      <form onSubmit={submit} className={`${cardClasses} grid gap-2 p-4`}>
        <label htmlFor="pasted-qr" className="flex items-center gap-2 text-sm font-medium">
          <ClipboardPaste aria-hidden="true" className="text-accent size-4" />
          Pegar QR
        </label>
        <div className="flex gap-2">
          <input
            id="pasted-qr"
            value={pasted}
            disabled={disabled}
            onChange={(e) => {
              setPasted(e.target.value);
            }}
            placeholder="SP1.…"
            autoComplete="off"
            spellCheck={false}
            className={`${fieldClasses} min-w-0 flex-1 font-mono`}
          />
          <Button type="submit" variant="secondary" disabled={disabled}>
            Validar
          </Button>
        </div>
      </form>
    </section>
  );
}
