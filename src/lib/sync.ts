import { ensureVault } from "./defaults";
import { parseState } from "./storage";
import type { FinState } from "./types";

/* ------------------------------------------------------------------ types */

export interface SyncEnvelope {
  app: "hisab";
  v: 1;
  createdAt: number;
  from: string;
  deviceId: string;
  state: FinState;
}

export interface SyncPayload {
  envelope: SyncEnvelope;
  state: FinState;
  createdAt: number;
  from: string;
  deviceId: string;
}

export interface DeviceInfo {
  id: string;
  label: string;
}

export interface MergeDiff {
  transactionsAdded: number;
  transactionsUpdated: number;
  accountsChanged: number;
  categoriesChanged: number;
  goalsChanged: number;
  fitnessChanged: number;
  fitnessSettingsChanged: number;
}

export interface LastSync {
  at: number;
  direction: "sent" | "merged" | "replaced";
  summary: string;
  peer?: string;
}

export class SyncCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SyncCodeError";
  }
}

const CODE_DEFLATE = "HSB1";
const CODE_PLAIN = "HSB0";
const CODE_PATTERN = /HSB[01]\.[0-9a-fA-F]{8}\.[A-Za-z0-9_-]+/;
const DEVICE_KEY = "hisab.device";
const LAST_SYNC_KEY = "hisab.sync.last";

/* ------------------------------------------------------------- device info */

function detectDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Browser";
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return "iPhone";
  if (/iPad/i.test(ua)) return "iPad";
  if (/Android/i.test(ua)) return "Android phone";
  if (/Macintosh/i.test(ua)) return "Mac browser";
  if (/Windows/i.test(ua)) return "Windows browser";
  return "Browser";
}

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** A stable, anonymous name for this browser so a sync code can say where it came from. */
export function getDevice(): DeviceInfo {
  if (typeof window === "undefined") return { id: "server", label: "Browser" };
  try {
    const stored = JSON.parse(window.localStorage.getItem(DEVICE_KEY) ?? "null") as Partial<DeviceInfo> | null;
    if (stored && typeof stored.id === "string" && typeof stored.label === "string") {
      return { id: stored.id, label: stored.label };
    }
  } catch {
    // Storage can be blocked; a session-only identity still works.
  }
  const info: DeviceInfo = { id: randomId(), label: detectDeviceLabel() };
  try {
    window.localStorage.setItem(DEVICE_KEY, JSON.stringify(info));
  } catch {
    // Ignore: the code still carries a label, just no stable id across reloads.
  }
  return info;
}

/* ------------------------------------------------------------------ base64 */

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/* ---------------------------------------------------------------- checksum */

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/* ------------------------------------------------------------- compression */

async function transformBytes(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  // Copy into a plain ArrayBuffer-backed view so the stream accepts it. The read
  // side is consumed through pipeThrough: writing and closing by hand deadlocks
  // once the transform's output queue fills up.
  const source = new Blob([new Uint8Array(bytes)]).stream();
  const piped = source.pipeThrough(stream);
  const buffer = await new Response(piped).arrayBuffer();
  return new Uint8Array(buffer);
}

/* ------------------------------------------------------------------ encode */

/** Pack the whole ledger into one text code that can be sent through any chat app. */
export async function createSyncCode(state: FinState): Promise<{ code: string; createdAt: number; from: string; device: DeviceInfo }> {
  const device = getDevice();
  const createdAt = Date.now();
  const envelope: SyncEnvelope = {
    app: "hisab",
    v: 1,
    createdAt,
    from: device.label,
    deviceId: device.id,
    state,
  };
  const json = JSON.stringify(envelope);
  const rawBytes = new TextEncoder().encode(json);

  let code: string;
  if (typeof CompressionStream !== "undefined") {
    const compressed = await transformBytes(rawBytes, new CompressionStream("deflate-raw"));
    const body = bytesToBase64Url(compressed);
    code = `${CODE_DEFLATE}.${fnv1a(body)}.${body}`;
  } else {
    const body = bytesToBase64Url(rawBytes);
    code = `${CODE_PLAIN}.${fnv1a(body)}.${body}`;
  }
  return { code, createdAt, from: device.label, device };
}

/* ------------------------------------------------------------------ decode */

/** Read a code pasted from another phone. Throws SyncCodeError with a plain explanation. */
export async function readSyncCode(input: string): Promise<SyncPayload> {
  const cleaned = input.replace(/\s+/g, "");
  const match = cleaned.match(CODE_PATTERN);
  if (!match) {
    throw new SyncCodeError("That does not look like a Hisab sync code. Paste the whole code, starting with HSB1.");
  }
  const code = match[0];
  const [prefix, sum, body] = code.split(".");
  if (fnv1a(body) !== sum.toLowerCase()) {
    throw new SyncCodeError("This sync code is incomplete or damaged. Create a fresh code and send it again.");
  }

  let bytes: Uint8Array;
  try {
    bytes = base64UrlToBytes(body);
  } catch {
    throw new SyncCodeError("This sync code could not be read. Create a fresh code and try again.");
  }

  if (prefix === CODE_DEFLATE) {
    if (typeof DecompressionStream === "undefined") {
      throw new SyncCodeError("This browser is too old to open compressed sync codes. Update it, or send a backup file instead.");
    }
    try {
      bytes = await transformBytes(bytes, new DecompressionStream("deflate-raw"));
    } catch {
      throw new SyncCodeError("This sync code could not be unpacked. Create a fresh code and try again.");
    }
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new SyncCodeError("This sync code could not be read. Create a fresh code and try again.");
  }

  if (typeof parsed !== "object" || parsed === null) {
    throw new SyncCodeError("This is not a Hisab sync code.");
  }
  const raw = parsed as Partial<SyncEnvelope>;
  if (raw.app !== "hisab" || raw.v !== 1) {
    throw new SyncCodeError("This code is from a different app or a newer version of Hisab.");
  }
  const state = parseState(raw.state);
  if (!state) {
    throw new SyncCodeError("The ledger inside this code is not valid, so nothing was changed on this phone.");
  }
  const createdAt = typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now();
  const from = typeof raw.from === "string" && raw.from.trim() ? raw.from.trim().slice(0, 40) : "Another phone";
  const deviceId = typeof raw.deviceId === "string" ? raw.deviceId : "unknown";
  return {
    envelope: { app: "hisab", v: 1, createdAt, from, deviceId, state },
    state,
    createdAt,
    from,
    deviceId,
  };
}

/* ------------------------------------------------------------------- merge */

type SyncRecord = { id: string; updatedAt?: number };

function mergeCollection<T extends SyncRecord>(local: T[], remote: T[], tombstones: Record<string, number>): T[] {
  const byId = new Map<string, T>();
  for (const item of local) byId.set(item.id, item);
  for (const item of remote) {
    const existing = byId.get(item.id);
    // Last write wins; a tie keeps what is already on this phone.
    if (!existing || (item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) byId.set(item.id, item);
  }
  for (const [id, deletedAt] of Object.entries(tombstones)) {
    const item = byId.get(id);
    if (item && deletedAt > (item.updatedAt ?? 0)) byId.delete(id);
  }
  return [...byId.values()];
}

/**
 * Combine two ledgers without losing either side's work:
 * records are matched by id, the newer edit wins, and deletions stay deleted.
 */
export function mergeStates(local: FinState, remote: FinState): FinState {
  const tombstones: Record<string, number> = { ...(local.tombstones ?? {}) };
  for (const [id, at] of Object.entries(remote.tombstones ?? {})) {
    tombstones[id] = Math.max(tombstones[id] ?? 0, at);
  }

  const accounts = ensureVault(mergeCollection(local.accounts, remote.accounts, tombstones));
  const categories = mergeCollection(local.categories, remote.categories, tombstones);
  const goals = mergeCollection(local.goals, remote.goals, tombstones);
  const fitnessSessions = mergeCollection(local.fitnessSessions ?? [], remote.fitnessSessions ?? [], tombstones);
  const mergedTransactions = mergeCollection(local.transactions, remote.transactions, tombstones);

  const accountIds = new Set(accounts.map((a) => a.id));
  const categoryIds = new Set(categories.map((c) => c.id));
  const transactions = mergedTransactions.filter(
    (t) =>
      accountIds.has(t.accountId) &&
      (t.type !== "transfer" || (t.toAccountId !== null && accountIds.has(t.toAccountId))) &&
      (t.type === "transfer" || (t.categoryId !== null && categoryIds.has(t.categoryId))),
  );

  const remoteSettingsNewer = (remote.settingsUpdatedAt ?? 0) > (local.settingsUpdatedAt ?? 0);
  const chosenSettings = remoteSettingsNewer ? remote.settings : local.settings;

  return {
    version: 1,
    accounts,
    categories,
    transactions,
    goals,
    fitnessSessions,
    fitnessSettings: remoteSettingsNewer ? remote.fitnessSettings : local.fitnessSettings,
    settings: {
      name: chosenSettings.name,
      nepaliNumerals: chosenSettings.nepaliNumerals,
      autoSave: chosenSettings.autoSave,
      // Privacy is a property of the phone in your hand, not of the ledger.
      hideAmounts: local.settings.hideAmounts,
    },
    settingsUpdatedAt: Math.max(local.settingsUpdatedAt ?? 0, remote.settingsUpdatedAt ?? 0),
    tombstones,
  };
}

function changedCount<T extends SyncRecord>(before: T[], after: T[]): number {
  const map = new Map(before.map((item) => [item.id, item]));
  let changed = 0;
  for (const item of after) {
    const old = map.get(item.id);
    if (!old || JSON.stringify(old) !== JSON.stringify(item)) changed += 1;
  }
  return changed;
}

/** How merging a code would change what is on this phone right now. */
export function diffForMerge(local: FinState, remote: FinState): MergeDiff {
  const merged = mergeStates(local, remote);
  const localIds = new Set(local.transactions.map((t) => t.id));
  return {
    transactionsAdded: merged.transactions.filter((t) => !localIds.has(t.id)).length,
    transactionsUpdated: changedCount(local.transactions, merged.transactions) - merged.transactions.filter((t) => !localIds.has(t.id)).length,
    accountsChanged: changedCount(local.accounts, merged.accounts),
    categoriesChanged: changedCount(local.categories, merged.categories),
    goalsChanged: changedCount(local.goals, merged.goals),
    fitnessChanged: changedCount(local.fitnessSessions ?? [], merged.fitnessSessions ?? []),
    fitnessSettingsChanged: JSON.stringify(local.fitnessSettings) === JSON.stringify(merged.fitnessSettings) ? 0 : 1,
  };
}

/* -------------------------------------------------------------- last sync */

export function loadLastSync(): LastSync | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = JSON.parse(window.localStorage.getItem(LAST_SYNC_KEY) ?? "null") as Partial<LastSync> | null;
    if (raw && typeof raw.at === "number" && typeof raw.summary === "string" && raw.direction) {
      return raw as LastSync;
    }
  } catch {
    // Ignore malformed local metadata.
  }
  return null;
}

export function saveLastSync(entry: Omit<LastSync, "at"> & { at?: number }): LastSync {
  const full: LastSync = { ...entry, at: entry.at ?? Date.now() };
  if (typeof window === "undefined") return full;
  try {
    window.localStorage.setItem(LAST_SYNC_KEY, JSON.stringify(full));
  } catch {
    // Non-critical metadata.
  }
  return full;
}

/* ------------------------------------------------------------------ helpers */

export function buildSyncLink(code: string): string {
  if (typeof window === "undefined") return `/sync#c=${encodeURIComponent(code)}`;
  return `${window.location.origin}/sync#c=${encodeURIComponent(code)}`;
}

/** Turn an epoch timestamp into a short, human phrase such as "4 minutes ago". */
export function timeAgo(at: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - at) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
