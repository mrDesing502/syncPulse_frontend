import { formatHlc, importQrPublicKey, parseHlc, tick, uuidv7, type ScanRecord } from "../shared";
import { DEVICE_KEY, type DeviceRow, type GateDb, type ScanRow } from "./db";
import { decideVerdict, verifyGateQr, type Verdict } from "./verdict";

export interface ScanOutcome {
  verdict: Verdict;
  /** null si el QR no es válido (no se guarda: no hay boleto que registrar). */
  ticketId: string | null;
  scanId: string | null;
  /** Zona del boleto según el QR. */
  zona: string | null;
}

export class NotReadyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotReadyError";
  }
}

const keyCache = new Map<string, Promise<CryptoKey>>();
function publicKeyOf(text: string): Promise<CryptoKey> {
  let key = keyCache.get(text);
  if (!key) {
    key = importQrPublicKey(text);
    keyCache.set(text, key);
    key.catch(() => keyCache.delete(text));
  }
  return key;
}

/** Avanza el HLC del dispositivo (`tick` de shared) con la hora física `nowMs`. */
export function nextHlc(device: Pick<DeviceRow, "hlc" | "deviceId">, nowMs: number): string {
  const local = parseHlc(device.hlc) ?? { wallMs: 0, counter: 0, nodeId: device.deviceId };
  return formatHlc(tick(local, nowMs));
}

/**
 * Valida un QR sin red y, si trae un boleto del evento, guarda el `ScanRecord` (también los
 * rechazados localmente: el servidor decide). El HLC avanza y se persiste en la misma transacción.
 */
export async function processScan(
  db: GateDb,
  qrText: string,
  now: () => number = Date.now,
): Promise<ScanOutcome> {
  const qr = qrText.trim();
  const device = await db.getDevice();
  if (!device) throw new NotReadyError("Dispositivo sin parear");
  if (device.publicKey === null) throw new NotReadyError("Falta descargar el manifiesto");

  const verification = await verifyGateQr(qr, await publicKeyOf(device.publicKey), device.eventId);
  if (!verification.ok) return { verdict: "QR_INVALIDO", ticketId: null, scanId: null, zona: null };
  const { ticketId, zona } = verification.payload;

  return db.transaction("rw", [db.device, db.tickets, db.scans], async () => {
    const current = await db.getDevice();
    if (current?.deviceId !== device.deviceId) throw new NotReadyError("Dispositivo sin parear");
    const ticket = await db.tickets.get(ticketId);
    const alreadyScanned =
      (await db.scans
        .where("ticketId")
        .equals(ticketId)
        .filter((s) => s.verdict === "OK")
        .count()) > 0;
    const verdict = decideVerdict({
      verification,
      ticket,
      gate: current.gate,
      policy: current.policy,
      alreadyScanned,
    });

    const nowMs = now();
    const hlc = nextHlc(current, nowMs);
    const record: ScanRecord = {
      scanId: uuidv7(nowMs),
      deviceId: current.deviceId,
      gateId: current.gateId,
      ticketId,
      qr,
      scannedAt: new Date(nowMs).toISOString(),
      hlc,
    };
    const row: ScanRow = {
      scanId: record.scanId,
      ticketId,
      record,
      verdict,
      state: "pending",
      batchId: null,
      result: null,
    };
    await db.scans.add(row);
    await db.device.update(DEVICE_KEY, { hlc });
    return { verdict, ticketId, scanId: record.scanId, zona };
  });
}
