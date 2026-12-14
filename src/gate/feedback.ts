import type { Verdict } from "./verdict";

export type Tone = "ok" | "warn" | "bad";

export const VERDICT_UI: Record<Verdict, { tone: Tone; title: string; hint: string }> = {
  OK: { tone: "ok", title: "Adelante", hint: "Boleto válido" },
  YA_ESCANEADO: {
    tone: "warn",
    title: "Ya escaneado",
    hint: "Este boleto ya entró por esta puerta",
  },
  DESCONOCIDO: {
    tone: "warn",
    title: "Boleto desconocido",
    hint: "No está en el manifiesto local; consulta al supervisor",
  },
  REVOCADO: { tone: "bad", title: "Boleto revocado", hint: "No dejar pasar" },
  OTRA_ZONA: { tone: "bad", title: "Otra zona", hint: "El boleto es de otra zona" },
  QR_INVALIDO: { tone: "bad", title: "QR inválido", hint: "Firma, formato o evento incorrectos" },
};

const SOUND: Record<Tone, { freq: number; ms: number; pulses: number }> = {
  ok: { freq: 880, ms: 120, pulses: 1 },
  warn: { freq: 440, ms: 150, pulses: 2 },
  bad: { freq: 220, ms: 400, pulses: 1 },
};
const VIBRATION: Record<Tone, number[]> = {
  ok: [80],
  warn: [120, 80, 120],
  bad: [400],
};

let audio: AudioContext | undefined;

/** Pitido con WebAudio (sin archivos) y vibración, si el dispositivo las tiene. */
export function playFeedback(tone: Tone): void {
  try {
    if (typeof AudioContext !== "undefined") {
      audio ??= new AudioContext();
      const { freq, ms, pulses } = SOUND[tone];
      const start = audio.currentTime;
      for (let i = 0; i < pulses; i++) {
        const t = start + (i * ms * 1.6) / 1000;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = tone === "bad" ? "square" : "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + ms / 1000);
      }
    }
  } catch {
    // Sin audio: no es crítico.
  }
  if ("vibrate" in navigator) navigator.vibrate(VIBRATION[tone]);
}
