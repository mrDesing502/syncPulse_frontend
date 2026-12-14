import {
  verifyQr,
  type EventPolicy,
  type ManifestGate,
  type ManifestTicket,
  type QrVerifyResult,
} from "../shared";

export const VERDICTS = [
  "OK",
  "YA_ESCANEADO",
  "REVOCADO",
  "QR_INVALIDO",
  "OTRA_ZONA",
  "DESCONOCIDO",
] as const;
export type Verdict = (typeof VERDICTS)[number];

/** Largo máximo de `ScanRecord.qr`. */
export const MAX_QR_LENGTH = 1024;

export interface VerdictInput {
  verification: QrVerifyResult;
  /** Boleto del manifiesto local (undefined si no está). */
  ticket: Pick<ManifestTicket, "zona" | "status"> | undefined;
  gate: Pick<ManifestGate, "zone"> | null;
  policy: EventPolicy | null;
  /** Ya hay un escaneo local con veredicto OK de este boleto en esta puerta. */
  alreadyScanned: boolean;
}

/**
 * ¿Cuenta un escaneo previo en esta puerta como repetido? En `entry_exit` el mismo boleto
 * entra y sale por puertas distintas, así que la puerta no lo bloquea: decide el servidor.
 */
export function blocksRepeat(policy: EventPolicy | null): boolean {
  return policy !== "entry_exit";
}

/** Veredicto local puro. Solo decide dejar pasar; el servidor es la fuente de verdad. */
export function decideVerdict({
  verification,
  ticket,
  gate,
  policy,
  alreadyScanned,
}: VerdictInput): Verdict {
  if (!verification.ok) return "QR_INVALIDO";
  if (!ticket) return "DESCONOCIDO";
  if (ticket.status === "revoked") return "REVOCADO";
  if (gate?.zone != null && gate.zone !== ticket.zona) return "OTRA_ZONA";
  if (alreadyScanned && blocksRepeat(policy)) return "YA_ESCANEADO";
  return "OK";
}

/** Verifica firma, formato y evento del QR (sin red). */
export async function verifyGateQr(
  qr: string,
  publicKey: CryptoKey,
  eventId: string,
): Promise<QrVerifyResult> {
  if (qr.length === 0 || qr.length > MAX_QR_LENGTH) return { ok: false, reason: "malformed" };
  return verifyQr(qr, publicKey, { expectedEventId: eventId });
}
