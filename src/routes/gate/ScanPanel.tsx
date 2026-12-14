import { useEffect, useRef, useState, type SubmitEvent } from "react";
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
      <div className="border-line bg-panel relative overflow-hidden rounded-md border">
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Vista de la cámara"
          className={`aspect-video w-full bg-black object-cover ${camera === "off" ? "hidden" : ""}`}
        />
        <div className="flex items-center justify-between gap-3 p-3">
          <span className="text-ink-dim text-sm">
            {camera === "on"
              ? "Apunta al QR"
              : camera === "starting"
                ? "Abriendo cámara…"
                : "Cámara apagada"}
          </span>
          <button
            type="button"
            disabled={disabled || camera === "starting"}
            onClick={camera === "off" ? startCamera : stopCamera}
            className="bg-status-ok text-surface rounded px-4 py-2 font-semibold disabled:opacity-60"
          >
            {camera === "off" ? "Abrir cámara" : "Cerrar cámara"}
          </button>
        </div>
        {cameraError && <p className="text-status-warn px-3 pb-3 text-sm">{cameraError}</p>}
      </div>

      <form onSubmit={submit} className="grid gap-2">
        <label htmlFor="pasted-qr" className="text-sm font-medium">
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
            className="border-line bg-surface min-w-0 flex-1 rounded border px-3 py-2 font-mono text-sm"
          />
          <button
            type="submit"
            disabled={disabled}
            className="border-line rounded border px-4 py-2 font-semibold disabled:opacity-60"
          >
            Validar
          </button>
        </div>
      </form>
    </section>
  );
}
