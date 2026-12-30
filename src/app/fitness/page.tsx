"use client";

import { Activity, ArrowDown, ArrowUp, Check, Clock, Moon, Plus, Sun, Trophy } from "@phosphor-icons/react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader, PageSkeleton } from "@/components/page-header";
import { useToast } from "@/components/toast";
import { Button, Card, CardHeader, Field, inputClass, Modal, Segmented } from "@/components/ui";
import { FITNESS_FOCUS_LABEL, workoutsThisWeek } from "@/lib/fitness";
import { formatBsKey, todayBs, toBsKey } from "@/lib/bs";
import { spendableAccounts } from "@/lib/autosave";
import { useFin } from "@/lib/store";
import type { FitnessFocus, FitnessPeriod } from "@/lib/types";

const FOCUS_OPTIONS = [
  { value: "strength" as const, label: "Strength" },
  { value: "cardio" as const, label: "Cardio" },
  { value: "mobility" as const, label: "Mobility" },
  { value: "sport" as const, label: "Sport" },
  { value: "other" as const, label: "Other" },
];

const PERIOD_OPTIONS = [
  { value: "day" as const, label: "Day", icon: <Sun size={16} /> },
  { value: "night" as const, label: "Night", icon: <Moon size={16} /> },
];

export default function FitnessPage() {
  const { state, ready, addFitnessSession, setFitnessSettings, addTransaction, fmt } = useFin();
  const { toast } = useToast();
  const [period, setPeriod] = useState<FitnessPeriod>("day");
  const [focus, setFocus] = useState<FitnessFocus>("strength");
  const [minutes, setMinutes] = useState(30);
  const [penaltyOpen, setPenaltyOpen] = useState(false);

  if (!ready) return <PageSkeleton />;

  const todayKey = toBsKey(todayBs());
  const sessions = state.fitnessSessions ?? [];
  const settings = state.fitnessSettings;
  const weekly = workoutsThisWeek(sessions, todayKey);
  const workouts = sessions.filter((session) => !session.missed);
  const nextMilestone = Array.from(
    { length: Math.floor(workouts.length / settings.milestoneEvery) },
    (_, index) => (index + 1) * settings.milestoneEvery,
  ).find((milestone) => !state.transactions.some((tx) => tx.fitnessMilestone === milestone));
  const recent = [...sessions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, 8);
  const spendable = spendableAccounts(state);
  const activeAccount = spendable.find((account) => account.type === "cash") ?? spendable[0];

  const logWorkout = () => {
    addFitnessSession({ date: todayKey, period, focus, minutes, missed: false });
    toast(`${FITNESS_FOCUS_LABEL[focus]} workout saved`);
  };

  const logMissed = () => {
    if (settings.penaltyAmount > 0) {
      setPenaltyOpen(true);
      return;
    }
    addFitnessSession({ date: todayKey, period, focus, minutes: 0, missed: true });
    toast("Missed session logged");
  };

  const logMissedOnly = () => {
    addFitnessSession({ date: todayKey, period, focus, minutes: 0, missed: true });
    toast("Missed session logged without a penalty");
  };

  const confirmMissedWithPenalty = () => {
    if (!activeAccount) {
      toast("Add a spendable account before recording a penalty", "error");
      return;
    }
    const category = state.categories.find((item) => item.type === "expense" && item.id === "cat_other") ?? state.categories.find((item) => item.type === "expense");
    if (!category) {
      toast("Add an expense category before recording a penalty", "error");
      return;
    }
    const sessionId = addFitnessSession({ date: todayKey, period, focus, minutes: 0, missed: true });
    addTransaction({
      type: "expense",
      amount: settings.penaltyAmount,
      categoryId: category.id,
      accountId: activeAccount.id,
      toAccountId: null,
      date: todayKey,
      note: "Fitness missed-session penalty",
      fitnessSessionId: sessionId,
    });
    toast(`${fmt(settings.penaltyAmount)} penalty recorded in Hisab`);
  };

  const claimReward = () => {
    if (!nextMilestone || settings.rewardAmount <= 0) return;
    if (!activeAccount) {
      toast("Add a spendable account before claiming a reward", "error");
      return;
    }
    const category = state.categories.find((item) => item.type === "income" && item.id === "cat_other_income") ?? state.categories.find((item) => item.type === "income");
    if (!category) {
      toast("Add an income category before claiming a reward", "error");
      return;
    }
    addTransaction({
      type: "income",
      amount: settings.rewardAmount,
      categoryId: category.id,
      accountId: activeAccount.id,
      toAccountId: null,
      date: todayKey,
      note: `Fitness milestone · ${nextMilestone} workouts`,
      fitnessMilestone: nextMilestone,
    });
    toast(`${fmt(settings.rewardAmount)} reward added to Hisab`);
  };

  return (
    <div className="animate-fade">
      <PageHeader title="Fitness" subtitle="Day and night training, milestones, and money tracked together in Hisab." />

      <section className="grid gap-3 sm:grid-cols-3" aria-label="Fitness progress">
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">This week</p>
          <p className="font-display mt-2 text-4xl font-semibold leading-none text-ink">{weekly.length}<span className="text-xl text-muted"> / {settings.weeklyTarget}</span></p>
          <p className="mt-2 text-sm text-ink-soft">workouts logged</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Total training</p>
          <p className="font-display mt-2 text-4xl font-semibold leading-none text-ink">{workouts.length}</p>
          <p className="mt-2 text-sm text-ink-soft">sessions completed</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Next reward</p>
          <p className="font-display mt-2 text-4xl font-semibold leading-none text-brand">{fmt(settings.rewardAmount)}</p>
          <p className="mt-2 text-sm text-ink-soft">{nextMilestone ? `at ${nextMilestone} completed workouts` : `at ${Math.floor(workouts.length / settings.milestoneEvery + 1) * settings.milestoneEvery} completed workouts`}</p>
        </Card>
      </section>

      <Card className="mt-4 overflow-hidden">
        <div className="bg-sidebar px-5 py-5 text-cream sm:px-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10"><Activity size={22} /></span>
            <div>
              <h2 className="font-display text-2xl font-semibold leading-none">Today&apos;s training</h2>
              <p className="mt-1 text-sm text-cream/65">{formatBsKey(todayKey)}</p>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-4">
            <Segmented options={PERIOD_OPTIONS} value={period} onChange={setPeriod} ariaLabel="Workout time" className="self-start border-white/15 bg-white/10 [&_button]:text-cream/75 [&_button[aria-pressed=true]]:bg-cream [&_button[aria-pressed=true]]:text-sidebar" />
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cream/55">Focus</p>
              <div className="flex flex-wrap gap-2">
                {FOCUS_OPTIONS.map((option) => (
                  <button key={option.value} type="button" aria-pressed={focus === option.value} onClick={() => setFocus(option.value)} className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${focus === option.value ? "bg-cream text-sidebar" : "bg-white/10 text-cream/75 hover:bg-white/15"}`}>
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-cream/55">Minutes</p>
              <div className="flex gap-2">
                {[15, 30, 45, 60].map((value) => (
                  <button key={value} type="button" aria-pressed={minutes === value} onClick={() => setMinutes(value)} className={`min-h-10 min-w-14 rounded-full px-3 text-sm font-semibold ${minutes === value ? "bg-cream text-sidebar" : "bg-white/10 text-cream/75"}`}>{value}</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="cream" onClick={logWorkout}><Check size={17} weight="bold" /> Log workout</Button>
              <Button variant="secondary" onClick={logMissed} className="border-white/15 bg-white/10 text-cream hover:bg-white/15">Log missed</Button>
            </div>
          </div>
        </div>
      </Card>

      {nextMilestone && settings.rewardAmount > 0 ? (
        <section className="mt-4 flex flex-col gap-3 rounded-[26px] border border-brand/15 bg-brand-soft p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <Trophy size={22} weight="fill" className="mt-0.5 shrink-0 text-brand" />
            <div><h2 className="font-semibold text-ink">Milestone reached</h2><p className="mt-0.5 text-sm text-ink-soft">You completed {nextMilestone} workouts. Add the reward to your Hisab income.</p></div>
          </div>
          <Button onClick={claimReward} disabled={settings.rewardAmount <= 0}><Plus size={16} weight="bold" /> Claim {fmt(settings.rewardAmount)}</Button>
        </section>
      ) : null}

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader title="Training history" subtitle="Completed and missed sessions, newest first." />
          {recent.length === 0 ? (
            <div className="px-5 pb-5 pt-4 text-sm text-ink-soft">No training logged yet. Pick day or night and add your first session.</div>
          ) : (
            <ul className="divide-y divide-line px-5 pb-2 pt-2">
                {recent.map((session) => {
                  const penalty = session.missed ? state.transactions.find((tx) => tx.fitnessSessionId === session.id) : undefined;
                  return (
                    <li key={session.id} className="flex items-center gap-3 py-3.5">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${session.missed ? "bg-expense-soft text-expense" : "bg-brand-soft text-brand"}`}>
                        {session.period === "day" ? <Sun size={19} /> : <Moon size={19} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{session.missed ? "Missed session" : FITNESS_FOCUS_LABEL[session.focus]}</span>
                        <span className="mt-0.5 block text-xs text-muted">{formatBsKey(session.date)} · {session.period === "day" ? "Day" : "Night"}{session.missed ? "" : ` · ${session.minutes} min`}</span>
                      </span>
                      {session.missed ? <span className="text-right text-xs font-semibold text-expense">{penalty ? `${fmt(penalty.amount)} penalty` : "Missed"}</span> : <Clock size={17} className="text-muted" />}
                    </li>
                  );
                })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Fitness and Hisab" subtitle="Rewards and confirmed penalties become normal ledger entries." />
          <div className="flex flex-col gap-3 px-5 pb-5 pt-4">
            <div className="flex items-center justify-between rounded-2xl bg-brand-soft px-4 py-3"><span className="flex items-center gap-2 text-sm font-semibold text-brand-deep"><ArrowDown size={17} /> Milestone reward</span><span className="tnum font-semibold text-brand-deep">{fmt(settings.rewardAmount)}</span></div>
            <div className="flex items-center justify-between rounded-2xl bg-expense-soft px-4 py-3"><span className="flex items-center gap-2 text-sm font-semibold text-expense"><ArrowUp size={17} /> Missed-session penalty</span><span className="tnum font-semibold text-expense">{fmt(settings.penaltyAmount)}</span></div>
            <p className="text-xs leading-relaxed text-muted">A penalty is only added after you tap Log missed and confirm it. Nothing is sent to a bank or charged outside this ledger.</p>
            <div className="mt-1 rounded-2xl border border-line bg-surface-2/60 p-4">
              <h3 className="text-sm font-semibold text-ink">Your targets</h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="Workouts / week"><input aria-label="Weekly workout target" type="number" min={1} max={14} value={settings.weeklyTarget} onChange={(event) => setFitnessSettings({ weeklyTarget: Math.min(14, Math.max(1, Number(event.target.value) || 1)) })} className={inputClass} /></Field>
                <Field label="Milestone"><input aria-label="Workouts per reward milestone" type="number" min={1} max={100} value={settings.milestoneEvery} onChange={(event) => setFitnessSettings({ milestoneEvery: Math.min(100, Math.max(1, Number(event.target.value) || 1)) })} className={inputClass} /></Field>
                <Field label="Reward (Rs.)"><input aria-label="Fitness reward amount" type="number" min={0} max={1000000} value={settings.rewardAmount} onChange={(event) => setFitnessSettings({ rewardAmount: Math.min(1000000, Math.max(0, Number(event.target.value) || 0)) })} className={inputClass} /></Field>
                <Field label="Penalty (Rs.)"><input aria-label="Fitness penalty amount" type="number" min={0} max={1000000} value={settings.penaltyAmount} onChange={(event) => setFitnessSettings({ penaltyAmount: Math.min(1000000, Math.max(0, Number(event.target.value) || 0)) })} className={inputClass} /></Field>
              </div>
            <p className="mt-2 text-xs text-muted">Set either value to Rs. 0 to turn that ledger entry off.</p>
            </div>
            <a className="text-xs font-semibold text-brand underline underline-offset-2" href="https://www.who.int/initiatives/behealthy/physical-activity" target="_blank" rel="noreferrer">WHO activity guidance</a>
          </div>
        </Card>
      </div>

      <p className="mt-5 text-xs leading-relaxed text-muted">This tracker records planned workouts, not all daily movement. Build up gradually and choose activities that feel enjoyable and right for you.</p>
      <div className="mt-3"><Link href="/" className="text-sm font-semibold text-brand">← Back to money dashboard</Link></div>

      <Modal
        open={penaltyOpen}
        onClose={() => setPenaltyOpen(false)}
        title="Log missed workout?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => { logMissedOnly(); setPenaltyOpen(false); }}>Log miss only</Button>
            <Button variant="danger" onClick={() => { confirmMissedWithPenalty(); setPenaltyOpen(false); }}>Log miss + penalty</Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-soft">You can log the miss by itself, or add a {fmt(settings.penaltyAmount)} expense to your Hisab account. The penalty stays in this ledger and is never charged outside it.</p>
      </Modal>
    </div>
  );
}
