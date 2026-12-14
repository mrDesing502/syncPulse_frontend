/** Cámara con `BarcodeDetector` nativo; si no hay, `@zxing/browser` cargado bajo demanda. */

export interface ScannerHandle {
  engine: "native" | "zxing";
  stop(): void;
}

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorCtor {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

const DETECT_EVERY_MS = 200;
const VIDEO: MediaStreamConstraints = { video: { facingMode: "environment" }, audio: false };

async function nativeDetector(): Promise<BarcodeDetectorLike | null> {
  const Ctor = (globalThis as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  if (!Ctor) return null;
  try {
    const formats = (await Ctor.getSupportedFormats?.()) ?? ["qr_code"];
    if (!formats.includes("qr_code")) return null;
    return new Ctor({ formats: ["qr_code"] });
  } catch {
    return null;
  }
}

export async function startScanner(
  video: HTMLVideoElement,
  onCode: (text: string) => void,
): Promise<ScannerHandle> {
  const detector = await nativeDetector();
  if (detector) {
    const stream = await navigator.mediaDevices.getUserMedia(VIDEO);
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    let busy = false;
    const timer = setInterval(() => {
      if (busy || video.readyState < 2) return;
      busy = true;
      detector
        .detect(video)
        .then((codes) => {
          const text = codes[0]?.rawValue;
          if (text) onCode(text);
        })
        .catch(() => undefined)
        .finally(() => {
          busy = false;
        });
    }, DETECT_EVERY_MS);
    return {
      engine: "native",
      stop() {
        clearInterval(timer);
        for (const track of stream.getTracks()) track.stop();
        video.srcObject = null;
      },
    };
  }

  const { BrowserQRCodeReader } = await import("@zxing/browser");
  const reader = new BrowserQRCodeReader();
  const controls = await reader.decodeFromConstraints(VIDEO, video, (result) => {
    if (result) onCode(result.getText());
  });
  return {
    engine: "zxing",
    stop() {
      controls.stop();
    },
  };
}
