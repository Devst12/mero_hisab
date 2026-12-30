"use client";

// Sync reads the URL hash and local metadata when the page opens, then hands
// everything else to explicit button actions. The mount-time reads are intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import {
  ArrowsClockwise,
  CheckCircle,
  CloudSlash,
  Copy,
  DeviceMobile,
  ShareNetwork,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { Button, ConfirmDialog } from "@/components/ui";
import { cn } from "@/lib/cn";
import { useFin } from "@/lib/store";
import {
  SyncCodeError,
  buildSyncLink,
  createSyncCode,
  diffForMerge,
  getDevice,
  loadLastSync,
  mergeStates,
  readSyncCode,
  saveLastSync,
  timeAgo,
  type DeviceInfo,
  type LastSync,
  type MergeDiff,
  type SyncPayload,
} from "@/lib/sync";
import type { FinState } from "@/lib/types";
import { usePwa } from "@/components/pwa";

interface Preview {
  payload: SyncPayload;
  diff: MergeDiff;
  merged: FinState;
}

function counts(state: FinState) {
  return {
    tx: state.transactions.length,
    acc: state.accounts.length,
    goals: state.goals.length,
    fitness: state.fitnessSessions?.length ?? 0,
  };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function changeParts(diff: MergeDiff): string[] {
  const parts: string[] = [];
  if (diff.transactionsAdded > 0) parts.push(`${plural(diff.transactionsAdded, "new transaction")}`);
  if (diff.transactionsUpdated > 0) parts.push(`${plural(diff.transactionsUpdated, "updated transaction")}`);
  if (diff.accountsChanged > 0) parts.push(`${plural(diff.accountsChanged, "account change")}`);
  if (diff.categoriesChanged > 0) parts.push(`${plural(diff.categoriesChanged, "category change")}`);
  if (diff.goalsChanged > 0) parts.push(`${plural(diff.goalsChanged, "goal change")}`);
  if (diff.fitnessChanged > 0) parts.push(`${plural(diff.fitnessChanged, "fitness session")}`);
  if (diff.fitnessSettingsChanged > 0) parts.push("fitness settings");
  return parts;
}

function StepBadge({ n }: { n: number }) {
  return (
    <span className="font-display flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[18px] leading-none font-semibold text-brand-deep">
      {n}
    </span>
  );
}

export default function SyncPage() {
  const { state, ready, replaceState } = useFin();
  const { toast } = useToast();
  const { online } = usePwa();

  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [lastSync, setLastSync] = useState<LastSync | null>(null);
  const [canLink, setCanLink] = useState(false);

  const [code, setCode] = useState("");
  const [codeCreatedAt, setCodeCreatedAt] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  const [incoming, setIncoming] = useState("");
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [incomingPayload, setIncomingPayload] = useState<SyncPayload | null>(null);
  const [confirmReplace, setConfirmReplace] = useState(false);

  // The preview is derived from the ledger that is on this phone right now, so it
  // stays accurate even if a code arrives in the URL before local storage has loaded.
  const preview: Preview | null = incomingPayload
    ? {
        payload: incomingPayload,
        diff: diffForMerge(state, incomingPayload.state),
        merged: mergeStates(state, incomingPayload.state),
      }
    : null;

  const checkCode = async (raw: string) => {
    setReadError(null);
    setIncomingPayload(null);
    if (!raw.trim()) {
      setReadError("Paste a sync code first.");
      return;
    }
    setReading(true);
    try {
      const payload = await readSyncCode(raw);
      setIncomingPayload(payload);
    } catch (error) {
      setReadError(
        error instanceof SyncCodeError ? error.message : "That code could not be read. Create a fresh code and try again.",
      );
    } finally {
      setReading(false);
    }
  };

  // Device label, last-sync metadata, and a sync link arriving in the URL hash.
  useEffect(() => {
    setDevice(getDevice());
    setLastSync(loadLastSync());
    setCanLink(!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname));

    const hash = window.location.hash;
    const match = hash.match(/^#c=(.+)$/);
    if (!match) return;
    let raw = "";
    try {
      raw = decodeURIComponent(match[1]);
    } catch {
      return;
    }
    setIncoming(raw);
    window.history.replaceState(null, "", "/sync");
    void checkCode(raw);
    // Only on first mount: the hash is consumed once.
  }, []);

  if (!ready) return <PageSkeleton />;

  const mine = counts(state);

  const makeCode = async () => {
    setCreating(true);
    setCodeError(null);
    try {
      const result = await createSyncCode(state);
      setCode(result.code);
      setCodeCreatedAt(result.createdAt);
      setDevice(result.device);
      const entry: LastSync = {
        at: result.createdAt,
        direction: "sent",
        summary: `${plural(mine.tx, "transaction")}, ${plural(mine.acc, "account")}, ${plural(mine.fitness, "fitness session")}`,
      };
      setLastSync(saveLastSync(entry));
    } catch {
      setCodeError("This browser could not create a sync code. Export a backup from Settings instead.");
    } finally {
      setCreating(false);
    }
  };

  const shareCode = async () => {
    if (!code) return;
    const text = `Hisab sync code from ${device?.label ?? "this phone"}. Open Hisab, go to More then Sync between phones, paste this code and tap Check code.\n\n${code}`;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: "Hisab sync code", text });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    const ok = await copyText(text);
    toast(ok ? "Sync code copied" : "Could not copy. Select the code and copy it manually.", ok ? "success" : "error");
  };

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    toast(ok ? label : "Could not copy. Select the text and copy it manually.", ok ? "success" : "error");
  };

  const finish = (entry: Omit<LastSync, "at">, message: string) => {
    setLastSync(saveLastSync(entry));
    setIncomingPayload(null);
    setIncoming("");
    toast(message);
  };

  const applyMerge = () => {
    if (!preview) return;
    const parts = changeParts(preview.diff);
    const summary = parts.length > 0 ? parts.join(", ") : "already up to date";
    replaceState(preview.merged);
    finish(
      { direction: "merged", summary, peer: preview.payload.from },
      parts.length > 0 ? `Merged ${summary}` : "This phone already had everything in that code",
    );
  };

  const applyReplace = () => {
    if (!preview) return;
    const next: FinState = {
      ...preview.payload.state,
      settings: { ...preview.payload.state.settings, hideAmounts: state.settings.hideAmounts },
    };
    const incomingCounts = counts(next);
    replaceState(next);
    finish(
      { direction: "replaced", summary: `${plural(incomingCounts.tx, "transaction")} from ${preview.payload.from}`, peer: preview.payload.from },
      `Ledger replaced with the code from ${preview.payload.from}`,
    );
  };

  const diffParts = preview ? changeParts(preview.diff) : [];
  const incomingCounts = preview ? counts(preview.payload.state) : null;
  const codeCounts = code ? counts(state) : null;

  return (
    <div className="animate-fade">
      <PageHeader
        title="Sync"
        subtitle="Move your ledger between phones without an account. Create a code on one phone, open Hisab on the other, and paste it there."
      />

      <section className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[24px] border border-line bg-surface px-4 py-4 sm:px-5">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted">On this phone</p>
          <p className="font-display mt-0.5 text-[24px] leading-none font-semibold text-ink">
            {plural(mine.tx, "transaction")}, {plural(mine.acc, "account")}, {plural(mine.goals, "goal")}, {plural(mine.fitness, "fitness session")}
          </p>
          <p className="mt-1.5 text-xs text-muted">
            {device ? `This device is called ${device.label}.` : "Reading device name…"}{" "}
            {lastSync
              ? `Last sync ${timeAgo(lastSync.at)}: ${lastSync.summary}.`
              : "Nothing has been synced yet."}
          </p>
        </div>
        <div
          className={cn(
            "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold",
            online ? "bg-brand-soft text-brand-deep" : "bg-marigold-soft text-warn",
          )}
        >
          {online ? <CheckCircle size={15} weight="fill" /> : <CloudSlash size={15} weight="bold" />}
          {online ? "Online" : "Offline, codes still work"}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Send */}
        <section className="rounded-[28px] border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <StepBadge n={1} />
            <div className="min-w-0">
              <h2 className="font-display text-[26px] leading-none font-semibold text-ink">Send from this phone</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                Create a code that carries your whole ledger. Send it to your other phone through any app you trust.
              </p>
            </div>
          </div>

          <div className="mt-5">
            <Button className="w-full sm:w-auto" onClick={makeCode} disabled={creating}>
              <ArrowsClockwise size={17} weight="bold" className={creating ? "animate-spin" : undefined} />
              {creating ? "Creating code…" : code ? "Create a fresh code" : "Create sync code"}
            </Button>
            {codeError ? (
              <p className="mt-3 flex items-start gap-2 text-sm text-expense" role="alert">
                <WarningCircle size={17} weight="fill" className="mt-0.5 shrink-0" />
                {codeError}
              </p>
            ) : null}

            {code ? (
              <div className="mt-4">
                <label htmlFor="sync-code-out" className="text-xs font-semibold text-ink-soft">
                  Your sync code
                </label>
                <textarea
                  id="sync-code-out"
                  readOnly
                  value={code}
                  rows={3}
                  onFocus={(e) => e.currentTarget.select()}
                  className="mt-1.5 w-full resize-none rounded-2xl border border-line-strong bg-surface-2 p-3 font-mono text-[11px] leading-relaxed break-all text-ink-soft focus:border-brand focus:ring-2 focus:ring-brand/15 focus-visible:outline-none"
                />
                <p className="mt-2 text-xs text-muted">
                  Includes {codeCounts ? `${plural(codeCounts.tx, "transaction")}, ${plural(codeCounts.acc, "account")}, ${plural(codeCounts.goals, "goal")}, ${plural(codeCounts.fitness, "fitness session")}` : "your ledger"}
                  {codeCreatedAt ? `, created ${timeAgo(codeCreatedAt)}` : ""}.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button onClick={shareCode}>
                    <ShareNetwork size={17} weight="bold" /> Share code
                  </Button>
                  <Button variant="secondary" onClick={() => copy(code, "Sync code copied")}>
                    <Copy size={17} /> Copy code
                  </Button>
                  {canLink ? (
                    <Button variant="secondary" onClick={() => copy(buildSyncLink(code), "Sync link copied")}>
                      Copy link
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          <p className="mt-4 flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-muted">
            <ShieldCheck size={16} className="mt-0.5 shrink-0 text-brand" />
            <span>
              Codes are not uploaded to a server. Anyone who has a code can read the ledger inside it, so send it only to
              your own devices.
            </span>
          </p>
        </section>

        {/* Receive */}
        <section className="rounded-[28px] border border-line bg-surface p-5">
          <div className="flex items-start gap-3">
            <StepBadge n={2} />
            <div className="min-w-0">
              <h2 className="font-display text-[26px] leading-none font-semibold text-ink">Bring in from another phone</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                Paste a code created on your other phone. Nothing changes on this phone until you choose Merge or Replace.
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="sync-code-in" className="text-xs font-semibold text-ink-soft">
              Sync code from your other phone
            </label>
            <textarea
              id="sync-code-in"
              value={incoming}
              onChange={(e) => {
                setIncoming(e.target.value);
                if (readError) setReadError(null);
              }}
              rows={3}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              placeholder="Paste the code here, starting with HSB1…"
              className="mt-1.5 w-full resize-none rounded-2xl border border-line-strong bg-surface px-3 py-3 font-mono text-[12px] leading-relaxed break-all text-ink placeholder:font-sans placeholder:text-sm placeholder:text-muted/75 focus:border-brand focus:ring-2 focus:ring-brand/15 focus-visible:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button onClick={() => void checkCode(incoming)} disabled={reading || incoming.trim() === ""}>
                {reading ? "Checking…" : "Check code"}
              </Button>
              {incoming ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setIncoming("");
                    setIncomingPayload(null);
                    setReadError(null);
                  }}
                >
                  Clear
                </Button>
              ) : null}
            </div>

            {readError ? (
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-expense-soft px-3 py-2.5 text-sm leading-snug text-expense" role="alert">
                <WarningCircle size={17} weight="fill" className="mt-0.5 shrink-0" />
                {readError}
              </p>
            ) : null}

            {preview && incomingCounts ? (
              <div className="animate-pop mt-4 rounded-[22px] bg-surface-2 p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                    <DeviceMobile size={20} weight="fill" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">Code from {preview.payload.from}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Created {timeAgo(preview.payload.createdAt)}. Contains {plural(incomingCounts.tx, "transaction")},{" "}
                      {plural(incomingCounts.acc, "account")}, {plural(incomingCounts.goals, "goal")} and {plural(incomingCounts.fitness, "fitness session")}.
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-ink-soft">
                  {diffParts.length > 0 ? (
                    <>
                      Merging would bring <span className="font-semibold text-ink">{diffParts.join(", ")}</span>. Records
                      that changed on both phones keep the newest edit.
                    </>
                  ) : (
                    "This phone already has everything in that code. Merging changes nothing."
                  )}
                </p>

                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <Button className="sm:flex-1" onClick={applyMerge}>
                    Merge into this phone
                  </Button>
                  <Button variant="dangerOutline" className="sm:flex-1" onClick={() => setConfirmReplace(true)}>
                    Replace this phone
                  </Button>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-muted">
                  Merge keeps what is on both phones. Replace discards this phone&apos;s ledger and uses only the code.
                </p>
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-[28px] border border-line bg-surface-2/60 p-5">
        <h2 className="font-display text-[24px] leading-none font-semibold text-ink">How sync works</h2>
        <ol className="mt-4 flex list-decimal flex-col gap-2 pl-5 text-sm leading-relaxed text-ink-soft marker:font-semibold marker:text-brand">
          <li>Create a code on the phone that has the newer entries.</li>
          <li>Send it to your other phone with any chat app, or copy the link if Hisab is published online.</li>
          <li>Paste it on the other phone, tap Check code, then Merge. Both phones keep their own copy from then on.</li>
        </ol>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Nothing runs in the background and no server holds your ledger. Changes travel only when you create and send a
          new code, so create one on each phone after adding entries and merge both ways.
        </p>
      </section>

      <ConfirmDialog
        open={confirmReplace}
        onClose={() => setConfirmReplace(false)}
        onConfirm={applyReplace}
        title="Replace this phone's ledger?"
        description={
          preview
            ? `Your current ${plural(mine.tx, "transaction")}, ${plural(mine.acc, "account")} and ${plural(mine.goals, "goal")} will be replaced by the code from ${preview.payload.from}. This cannot be undone unless you exported a backup.`
            : ""
        }
        confirmLabel="Replace ledger"
      />
    </div>
  );
}
