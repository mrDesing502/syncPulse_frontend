import { Dexie, type EntityTable } from "dexie";
import type { EventPolicy, ManifestGate, ManifestTicket, ScanRecord, ScanResult } from "../shared";
import type { Verdict } from "./verdict";

/** Clave de la fila única de `device`. */
export const DEVICE_KEY = "self";

/** Dispositivo pareado (fila única). El token vive solo aquí, nunca en localStorage ni en la URL. */
export interface DeviceRow {
  id: typeof DEVICE_KEY;
  deviceId: string;
  eventId: string;
  gateId: string;
  name: string;
  /** Base de la API ("" = mismo origen). */
  baseUrl: string;
  token: string;
  /** Datos del manifiesto (null hasta la primera descarga). */
  publicKey: string | null;
  policy: EventPolicy | null;
  gate: ManifestGate | null;
  /** Cursor opaco del manifiesto (`nextCursor`); null = descarga completa. */
  cursor: string | null;
  manifestAt: string | null;
  /** HLC persistido (`formatHlc`). */
  hlc: string;
  /** El servidor respondió 401: el sync se detiene. */
  revoked: boolean;
  lastSyncAt: string | null;
  /** Último error de sync/manifiesto, para la barra de estado. */
  lastError: string | null;
}

export type TicketRow = ManifestTicket;

export type ScanState = "pending" | "sending" | "synced";

export interface ScanRow {
  scanId: string;
  ticketId: string;
  record: ScanRecord;
  /** Veredicto local en el momento del escaneo (solo decide dejar pasar). */
  verdict: Verdict;
  state: ScanState;
  batchId: string | null;
  /** Resultado del servidor (fuente de verdad). */
  result: ScanResult | null;
}

/** Lote persistido antes de enviarse: cada reintento reenvía exactamente `body`. */
export interface BatchRow {
  batchId: string;
  scanIds: string[];
  /** JSON exacto del `SyncBatch`. */
  body: string;
  attempts: number;
  createdAt: string;
  lastError: string | null;
}

export class GateDb extends Dexie {
  device!: EntityTable<DeviceRow, "id">;
  tickets!: EntityTable<TicketRow, "ticketId">;
  scans!: EntityTable<ScanRow, "scanId">;
  batches!: EntityTable<BatchRow, "batchId">;

  constructor(name = "syncpulse-gate") {
    super(name);
    this.version(1).stores({
      device: "id",
      tickets: "ticketId",
      scans: "scanId, state, ticketId, batchId",
      batches: "batchId, createdAt",
    });
  }

  getDevice(): Promise<DeviceRow | undefined> {
    return this.device.get(DEVICE_KEY);
  }

  /** Desparear: borra token, manifiesto, escaneos y lotes. */
  async wipe(): Promise<void> {
    await this.transaction("rw", [this.device, this.tickets, this.scans, this.batches], () =>
      Promise.all([
        this.device.clear(),
        this.tickets.clear(),
        this.scans.clear(),
        this.batches.clear(),
      ]),
    );
  }
}

export const db = new GateDb();
