"use client";

// Dialog forms copy their values into local state when they open; that sync-on-open is intentional.
/* eslint-disable react-hooks/set-state-in-effect */

import { Flag, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { BsDateField } from "@/components/bs-date-picker";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { Button, Card, ConfirmDialog, EmptyState, Field, IconButton, Modal, ProgressBar, inputClass } from "@/components/ui";
import { BS_MONTHS_EN, formatBs, fromBsKey, todayBs } from "@/lib/bs";
import { cn } from "@/lib/cn";
import { formatNpr, formatPercent, parseAmount } from "@/lib/format";
import { useFin } from "@/lib/store";
import { CATEGORY_COLORS, type Goal } from "@/lib/types";

function monthsUntil(deadlineKey: string, today: { y: number; m: number }): number {
  const d = fromBsKey(deadlineKey);
  return d.y * 12 + d.m - (today.y * 12 + today.m);
}

export default function GoalsPage() {
  const { state, ready, fmt, addGoal, updateGoal, deleteGoal } = useFin();
  const { toast } = useToast();
  const today = todayBs();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("0");
  const [hasDeadline, setHasDeadline] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [color, setColor] = useState<string>(CATEGORY_COLORS[0]);
  const [errors, setErrors] = useState<{ name?: string; target?: string; saved?: string }>({});

  const [contributing, setContributing] = useState<Goal | null>(null);
  const [contribution, setContribution] = useState("");
  const [contributionError, setContributionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Goal | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setName(editing.name);
      setTarget(String(editing.target));
      setSaved(String(editing.saved));
      setHasDeadline(editing.deadline !== null);
      setDeadline(editing.deadline ?? "");
      setColor(editing.color);
    } else {
      setName("");
      setTarget("");
      setSaved("0");
      setHasDeadline(false);
      setDeadline("");
      setColor(CATEGORY_COLORS[state.goals.length % CATEGORY_COLORS.length]);
    }
  }, [open, editing, state.goals.length]);

  useEffect(() => {
    if (!contributing) return;
    setContribution("");
    setContributionError(null);
  }, [contributing]);

  // /goals?add=120 prefills that amount once there is a goal to put it in.
  useEffect(() => {
    if (!ready || state.goals.length === 0) return;
    const add = Number(new URLSearchParams(window.location.search).get("add"));
    if (!Number.isFinite(add) || add <= 0) return;
    window.history.replaceState(null, "", "/goals");
    setContribution(String(add));
    setContributing([...state.goals].sort((a, b) => a.saved / Math.max(a.target, 1) - b.saved / Math.max(b.target, 1))[0]);
  }, [ready, state.goals]);

  if (!ready) return <PageSkeleton />;

  const openNew = () => {
    setEditing(null);
    setOpen(true);
  };
  const openEdit = (g: Goal) => {
    setEditing(g);
    setOpen(true);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Give the goal a name.";
    const targetValue = parseAmount(target);
    if (targetValue === null) next.target = "Enter a target greater than zero.";
    let savedValue: number | null = 0;
    if (saved.trim() !== "") {
      const n = Number(saved.replace(/[,\s]/g, ""));
      savedValue = Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
    }
    if (savedValue === null) next.saved = "Enter 0 or more.";
    if (Object.keys(next).length > 0 || targetValue === null || savedValue === null) {
      setErrors(next);
      return;
    }
    const payload = {
      name: name.trim(),
      target: targetValue,
      saved: savedValue,
      deadline: hasDeadline && deadline ? deadline : null,
      color,
    };
    if (editing) {
      updateGoal(editing.id, payload);
      toast("Goal updated");
    } else {
      addGoal(payload);
      toast("Goal created");
    }
    setOpen(false);
  };

  const addContribution = (event: FormEvent) => {
    event.preventDefault();
    if (!contributing) return;
    const parsed = parseAmount(contribution);
    if (parsed === null) {
      setContributionError("Enter an amount greater than zero.");
      return;
    }
    updateGoal(contributing.id, { saved: contributing.saved + parsed });
    toast(`${formatNpr(parsed)} added to ${contributing.name}`);
    setContributing(null);
  };

  const totalTarget = state.goals.reduce((s, g) => s + g.target, 0);
  const totalSaved = state.goals.reduce((s, g) => s + g.saved, 0);

  return (
    <div className="animate-fade">
      <PageHeader
        title="Savings goals"
        subtitle="Put money aside for what matters — a trip, a laptop, an emergency fund. Add to a goal whenever you save."
        actions={
          <Button onClick={openNew}>
            <Plus size={16} weight="bold" /> Add goal
          </Button>
        }
      />

      {state.goals.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Flag size={22} />}
            title="No goals yet"
            description="Create a goal with a target amount and, if you like, a deadline in Bikram Sambat. Then add to it as you save."
            action={
              <Button onClick={openNew}>
                <Plus size={16} weight="bold" /> Add goal
              </Button>
            }
          />
        </Card>
      ) : (
        <>
          <Card className="mb-5 flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-[13px] font-medium text-ink-soft">Saved across {state.goals.length} goal{state.goals.length === 1 ? "" : "s"}</p>
              <p className="tnum font-display mt-1 text-[34px] leading-none font-semibold tracking-tight text-ink">
                {fmt(totalSaved)} <span className="text-[16px] font-normal text-muted">of {fmt(totalTarget)}</span>
              </p>
            </div>
            <div className="w-full sm:w-56">
              <ProgressBar value={totalSaved} max={Math.max(totalTarget, 1)} label="Total goal progress" />
              <p className="tnum mt-1.5 text-right text-xs text-muted">
                {totalTarget > 0 ? formatPercent(totalSaved / totalTarget) : "0%"} of all targets
              </p>
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {state.goals.map((g) => {
              const ratio = g.target > 0 ? g.saved / g.target : 0;
              const done = g.saved >= g.target;
              const months = g.deadline ? monthsUntil(g.deadline, today) : null;
              return (
                <Card key={g.id} className="animate-rise group relative flex flex-col overflow-hidden p-5">
                  <span className="absolute inset-x-0 top-0 h-1" style={{ background: g.color }} aria-hidden="true" />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: `${g.color}18`, color: g.color }}>
                        <Flag size={19} weight="fill" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-[15px] font-semibold tracking-tight text-ink">{g.name}</h3>
                        <p className="text-xs text-muted">
                          {done ? "Goal reached" : g.deadline ? `Target · ${formatBs(fromBsKey(g.deadline))}` : "No deadline"}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <IconButton label={`Edit ${g.name}`} onClick={() => openEdit(g)}>
                        <PencilSimple size={16} />
                      </IconButton>
                      <IconButton label={`Delete ${g.name}`} tone="danger" onClick={() => setDeleting(g)}>
                        <Trash size={16} />
                      </IconButton>
                    </div>
                  </div>

                  <div className="mt-5">
                    <p className="tnum font-display text-[32px] leading-none font-semibold tracking-tight text-ink">
                      {fmt(g.saved)} <span className="text-[14px] font-normal text-muted">of {formatNpr(g.target)}</span>
                    </p>
                    <ProgressBar className="mt-3" value={g.saved} max={g.target} color={g.color} label={`${g.name} progress`} />
                    <div className="mt-1.5 flex items-baseline justify-between gap-2 text-xs">
                      <span className="tnum font-medium" style={{ color: done ? "var(--color-brand)" : "var(--color-ink-soft)" }}>
                        {formatPercent(ratio)} {done ? "· complete" : ""}
                      </span>
                      <span className="tnum text-muted">
                        {done ? `${fmt(g.saved - g.target)} over target` : `${fmt(g.target - g.saved)} to go`}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                    <span className={cn("text-xs", months !== null && months < 0 && !done ? "font-medium text-expense" : "text-muted")}>
                      {g.deadline === null
                        ? "No deadline set"
                        : done
                          ? "Well done!"
                          : months === null
                            ? ""
                            : months < 0
                              ? `Deadline passed (${BS_MONTHS_EN[fromBsKey(g.deadline).m - 1]} ${fromBsKey(g.deadline).y})`
                              : months === 0
                                ? "Due this month"
                                : `${months} month${months === 1 ? "" : "s"} left`}
                    </span>
                    <Button size="sm" variant="soft" onClick={() => setContributing(g)} disabled={done}>
                      <Plus size={14} weight="bold" /> Add money
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}

      {/* Create / edit goal */}
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit goal" : "New savings goal"}
        description="Targets are in Nepali rupees; the deadline uses Bikram Sambat."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="goal-form">
              {editing ? "Save changes" : "Create goal"}
            </Button>
          </>
        }
      >
        <form id="goal-form" onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field label="Goal name" htmlFor="goal-name" error={errors.name}>
            <input
              id="goal-name"
              data-autofocus
              type="text"
              maxLength={48}
              placeholder="e.g. Emergency fund, Dashain travel"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
              }}
              className={inputClass}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Target amount (NPR)" htmlFor="goal-target" error={errors.target}>
              <input
                id="goal-target"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value);
                  if (errors.target) setErrors((prev) => ({ ...prev, target: undefined }));
                }}
                className={cn(inputClass, "tnum", errors.target && "border-expense")}
              />
            </Field>
            <Field label="Already saved (NPR)" htmlFor="goal-saved" error={errors.saved}>
              <input
                id="goal-saved"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={saved}
                onChange={(e) => {
                  setSaved(e.target.value);
                  if (errors.saved) setErrors((prev) => ({ ...prev, saved: undefined }));
                }}
                className={cn(inputClass, "tnum", errors.saved && "border-expense")}
              />
            </Field>
          </div>

          <div className="flex flex-col gap-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-medium text-ink">
              <input
                type="checkbox"
                checked={hasDeadline}
                onChange={(e) => {
                  setHasDeadline(e.target.checked);
                  if (e.target.checked && !deadline) setDeadline(`${today.y}-${String(today.m).padStart(2, "0")}-${String(Math.min(today.d, 28)).padStart(2, "0")}`);
                }}
                className="h-4 w-4 rounded border-line-strong accent-[var(--color-brand)]"
              />
              Set a deadline (optional)
            </label>
            {hasDeadline ? <BsDateField id="goal-deadline" value={deadline} onChange={setDeadline} /> : null}
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-medium text-ink">Colour</span>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Goal colour">
              {CATEGORY_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color === c}
                  aria-label={`Colour ${c}`}
                  onClick={() => setColor(c)}
                  className={cn(
                    "h-8 w-8 rounded-full transition active:scale-95",
                    color === c ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : "hover:scale-105",
                  )}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        </form>
      </Modal>

      {/* Add money */}
      <Modal
        open={contributing !== null}
        onClose={() => setContributing(null)}
        title={contributing ? `Add money to ${contributing.name}` : "Add money"}
        description={
          contributing
            ? `${formatNpr(contributing.saved)} saved of ${formatNpr(contributing.target)} · ${formatNpr(Math.max(contributing.target - contributing.saved, 0))} to go`
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setContributing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="contribution-form">
              Add to goal
            </Button>
          </>
        }
      >
        <form id="contribution-form" onSubmit={addContribution} className="flex flex-col gap-4" noValidate>
          <Field label="Amount (NPR)" htmlFor="goal-contribution" error={contributionError}>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted">Rs.</span>
              <input
                id="goal-contribution"
                data-autofocus
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={contribution}
                onChange={(e) => {
                  setContribution(e.target.value);
                  if (contributionError) setContributionError(null);
                }}
                className={cn(inputClass, "tnum h-11 pl-10 text-base font-semibold", contributionError && "border-expense")}
              />
            </div>
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            deleteGoal(deleting.id);
            toast("Goal deleted", "info");
            setDeleting(null);
          }
        }}
        title={deleting ? `Delete "${deleting.name}"?` : "Delete goal?"}
        description="The goal and its saved amount are removed. Your transactions are not affected."
        confirmLabel="Delete goal"
      />
    </div>
  );
}
