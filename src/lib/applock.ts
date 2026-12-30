// Fingerprint app lock: WebAuthn platform authenticator, no PIN and no passcode
// fallback inside Hisab. The credential is bound to this browser + this device's
// screen lock; only a fingerprint enrolled on the phone can satisfy the prompt.

export const LOCK_KEY = "hisab.lock";
/** Every Hisab key on the device; erasing from the lock screen removes all of them. */
const ERASE_KEYS = [
  "hisab.v1",
  "hisab.lock",
  "hisab.device",
  "hisab.sync.last",
  "hisab.install.dismissed",
  "hisab.notices",
  "hisab.notices.seen",
];

/** The app locks again after this long out of sight. */
export const LOCK_AFTER_MS = 20_000;
/** After this long of failed attempts the lock screen offers the erase link. */
export const UNRECOGNISED_AFTER_MS = 8_000;

export interface LockConfig {
  v: 1;
  credentialId: string;
  createdAt: number;
  deviceLabel: string;
}

export type LockErrorCode = "failed" | "unavailable" | "insecure" | "storage" | "mismatch";

export class LockError extends Error {
  code: LockErrorCode;
  /** True when the prompt itself failed because the fingerprint was not recognised or it was cancelled. */
  notRecognised: boolean;
  constructor(code: LockErrorCode, message: string, notRecognised = false) {
    super(message);
    this.name = "LockError";
    this.code = code;
    this.notRecognised = notRecognised;
  }
}

/* ------------------------------------------------------------------ storage */

export function readLockConfig(): LockConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LockConfig> | null;
    if (!parsed || parsed.v !== 1 || typeof parsed.credentialId !== "string" || !parsed.credentialId) return null;
    return {
      v: 1,
      credentialId: parsed.credentialId,
      createdAt: typeof parsed.createdAt === "number" ? parsed.createdAt : 0,
      deviceLabel: typeof parsed.deviceLabel === "string" ? parsed.deviceLabel : "This phone",
    };
  } catch {
    return null;
  }
}

export function saveLockConfig(config: LockConfig | null): void {
  try {
    if (config) window.localStorage.setItem(LOCK_KEY, JSON.stringify(config));
    else window.localStorage.removeItem(LOCK_KEY);
  } catch {
    // Ignore: the caller checks storage availability before enrolling.
  }
}

export function lockStorageWorks(): boolean {
  try {
    const probe = "hisab.lock.probe";
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

function keysEndingWith(prefix: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (key && key.startsWith(prefix)) out.push(key);
  }
  return out;
}

/** Removes the ledger, the lock and every other Hisab key on this device. */
export function eraseEverything(): void {
  try {
    for (const key of ERASE_KEYS) window.localStorage.removeItem(key);
    for (const key of keysEndingWith("hisab.")) window.localStorage.removeItem(key);
  } catch {
    // Nothing else can be done if storage is blocked.
  }
}

/* --------------------------------------------------------------- capability */

export function isLockSupported(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  return window.isSecureContext && typeof PublicKeyCredential !== "undefined" && Boolean(navigator.credentials);
}

/** True when this device can show a built-in fingerprint / screen-lock prompt. */
export async function platformAuthenticatorAvailable(): Promise<boolean> {
  if (!isLockSupported()) return false;
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== "function") return false;
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ base64 */

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function challenge(): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(new ArrayBuffer(32));
  crypto.getRandomValues(bytes);
  return bytes;
}

/* ---------------------------------------------------------------- enrollment */

function enrollError(error: unknown): LockError {
  const name = error instanceof Error ? error.name : "";
  if (name === "SecurityError") {
    return new LockError("insecure", "Fingerprint lock needs Hisab to be opened over HTTPS (or localhost).");
  }
  if (name === "InvalidStateError") {
    return new LockError("storage", "A fingerprint is already set up for Hisab on this phone. Turn the lock off first, then set it up again.");
  }
  if (name === "NotSupportedError" || name === "ConstraintError") {
    return new LockError("unavailable", "This phone or browser cannot set up a fingerprint lock for Hisab.");
  }
  if (name === "NotAllowedError" || name === "AbortError") {
    return new LockError("failed", "Fingerprint setup was cancelled or timed out. Tap the button and touch the sensor to try again.");
  }
  return new LockError("failed", "Could not set up the fingerprint lock. Try again.");
}

/**
 * Asks the device to enroll a fingerprint credential for Hisab. Resolves with the
 * stored config; throws LockError with a plain explanation otherwise.
 */
export async function enrollFingerprint(deviceLabel: string): Promise<LockConfig> {
  if (!isLockSupported()) {
    throw new LockError("insecure", "Fingerprint lock needs Hisab to be opened over HTTPS (or localhost) in a browser with fingerprint support.");
  }
  if (!lockStorageWorks()) {
    throw new LockError("storage", "This browser is blocking storage, so the lock cannot be saved.");
  }

  const userId = new Uint8Array(new ArrayBuffer(16));
  crypto.getRandomValues(userId);

  let credential: PublicKeyCredential | null = null;
  try {
    credential = (await navigator.credentials.create({
      publicKey: {
        challenge: challenge(),
        rp: { name: "Hisab" },
        user: { id: userId, name: "hisab-lock", displayName: "Hisab app lock" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          residentKey: "discouraged",
          requireResidentKey: false,
          userVerification: "required",
        },
        timeout: 60_000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw enrollError(error);
  }

  if (!credential) {
    throw new LockError("failed", "Fingerprint setup was cancelled. Tap the button and touch the sensor to try again.");
  }

  const config: LockConfig = {
    v: 1,
    credentialId: toBase64Url(credential.rawId),
    createdAt: Date.now(),
    deviceLabel,
  };
  saveLockConfig(config);
  return config;
}

/* ------------------------------------------------------------------- unlock */

function unlockError(error: unknown): LockError {
  const name = error instanceof Error ? error.name : "";
  if (name === "SecurityError") {
    return new LockError("insecure", "Fingerprint unlock needs Hisab to be opened over HTTPS (or localhost).");
  }
  if (name === "NotSupportedError") {
    return new LockError("unavailable", "Fingerprint unlock is not available on this device.");
  }
  if (name === "InvalidStateError") {
    return new LockError("unavailable", "No fingerprint is set up on this phone any more.");
  }
  if (name === "NotAllowedError" || name === "AbortError") {
    return new LockError("failed", "Fingerprint not recognised. Tap and try again.", true);
  }
  return new LockError("failed", "Fingerprint check failed. Tap and try again.");
}

/**
 * Shows the device's fingerprint prompt for the enrolled credential. Resolves only
 * when the device confirms user verification; rejects with LockError otherwise.
 */
export async function verifyFingerprint(config: LockConfig): Promise<void> {
  if (!isLockSupported()) {
    throw new LockError("insecure", "Fingerprint unlock needs Hisab to be opened over HTTPS (or localhost).");
  }

  let assertion: PublicKeyCredential | null = null;
  try {
    assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: challenge(),
        allowCredentials: [{ id: fromBase64Url(config.credentialId), type: "public-key", transports: ["internal"] }],
        userVerification: "required",
        timeout: 60_000,
      },
    })) as PublicKeyCredential | null;
  } catch (error) {
    throw unlockError(error);
  }

  if (!assertion) {
    throw new LockError("failed", "Fingerprint not recognised. Tap and try again.", true);
  }
  if (toBase64Url(assertion.rawId) !== config.credentialId) {
    throw new LockError("mismatch", "That fingerprint belongs to a different setup. Only the fingerprint enrolled for Hisab can unlock it.");
  }

  const response = assertion.response as AuthenticatorAssertionResponse;
  const flags = new Uint8Array(response.authenticatorData)[32] ?? 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userVerified) {
    throw new LockError("failed", "Fingerprint not recognised. Tap and try again.", true);
  }
}
