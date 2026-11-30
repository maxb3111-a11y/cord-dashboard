"use client";

import { useState } from "react";
import {
  UtensilsCrossed,
  Sparkles,
  Lock,
  Unlock,
  RefreshCw,
  Save,
  ShoppingCart,
  Copy,
  Check,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { PlannedDay, WeeklyMealPlan } from "@/lib/meal-planner";

export function MealPlannerWidget({ onSaved }: { onSaved: () => void }) {
  const [plan, setPlan] = useState<WeeklyMealPlan | null>(null);
  const [usedVault, setUsedVault] = useState(false);
  const [lockedDays, setLockedDays] = useState<Record<string, PlannedDay>>({});
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [swappingDay, setSwappingDay] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          lockedDays,
          existingPlan: plan,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not generate meal plan.");
      } else {
        setPlan(json.plan);
        setUsedVault(Boolean(json.usedVaultHistory));
        setCheckedItems({});
      }
    } catch {
      setError("Network error while generating meal plan.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSwap(day: string, slot: "lunch" | "dinner") {
    if (!plan) return;
    setSwappingDay(`${day}-${slot}`);
    setError(null);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          lockedDays,
          existingPlan: plan,
          swapRequest: { day, slot },
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Swap failed.");
      } else {
        setPlan(json.plan);
      }
    } catch {
      setError("Network error while swapping meal.");
    } finally {
      setSwappingDay(null);
    }
  }

  function toggleLock(dayObj: PlannedDay) {
    setLockedDays((prev) => {
      const next = { ...prev };
      if (next[dayObj.day]) delete next[dayObj.day];
      else next[dayObj.day] = dayObj;
      return next;
    });
  }

  function updateDayField(
    dayName: string,
    field: "lunch" | "dinner" | "batchNote",
    value: string
  ) {
    setPlan((prev) => {
      if (!prev) return prev;
      const updatedDays = prev.days.map((d) =>
        d.day === dayName ? { ...d, [field]: value } : d
      );
      return { ...prev, days: updatedDays };
    });
    setLockedDays((prev) => {
      if (!prev[dayName]) return prev;
      return {
        ...prev,
        [dayName]: { ...prev[dayName], [field]: value },
      };
    });
  }

  function handleStartBlankWeek() {
    const today = new Date().toISOString().slice(0, 10);
    setError(null);
    setStatusMsg(null);
    setUsedVault(false);
    setLockedDays({});
    setCheckedItems({});
    setPlan({
      weekLabel: `Week of ${today}`,
      wasteSavingsNote: "Manual weekly plan — edit any lunch, dinner, or note and click Save to Obsidian.",
      days: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ].map((day) => ({
        day,
        lunch: "",
        dinner: "",
        batchNote: "",
        source: "vault",
      })),
      lidlShoppingList: [
        { aisle: "1. Fruit & Veg (Produce)", items: [] },
        { aisle: "2. Bakery", items: [] },
        { aisle: "3. Meat, Fish & Meat-Free", items: [] },
        { aisle: "4. Dairy & Chilled", items: [] },
        { aisle: "5. Tins, Rice, Pasta & Cupboard", items: [] },
        { aisle: "6. Frozen", items: [] },
        { aisle: "7. Snacks / Sainsbury's Top-Up", items: [] },
      ],
    });
  }

  async function handleSave() {
    if (!plan) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "save", plan }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json.error || "Could not save meal plan to Obsidian.");
      } else {
        setStatusMsg(`Saved to Obsidian (${json.path}) & synced Today's Meals`);
        onSaved();
      }
    } catch {
      setError("Network error while saving.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyShoppingList() {
    if (!plan) return;
    const lines = plan.lidlShoppingList.flatMap((a) => {
      const remaining = a.items.filter(
        (it) => !checkedItems[`${a.aisle}::${it}`]
      );
      if (remaining.length === 0) return [];
      return [`${a.aisle}`, ...remaining.map((it) => `- [ ] ${it}`), ""];
    });
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <section className="bento-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-400/25">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Vault-Backed Smart Meal Planner
              </h2>
              <p className="text-xs text-slate-400">
                2-person &ldquo;cook once, eat twice&rdquo; batch plan · ~70%
                vault favourites + 30% new · Lidl UK aisle list
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:brightness-110 active:scale-[0.97] disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {plan ? "Regenerate Unlocked" : "Generate Weekly Plan"}
            </button>

            <button
              type="button"
              onClick={handleStartBlankWeek}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#141821] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/40 hover:text-white active:scale-[0.97] disabled:opacity-50"
            >
              Manual Blank Week
            </button>

            {plan && (
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-[0.97] disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save to Obsidian
              </button>
            )}
          </div>
        </div>

        {plan && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span className="rounded-md bg-purple-500/15 px-2 py-0.5 font-mono text-[10px] text-purple-200">
              {usedVault
                ? "Loaded wiki/Meal Planning.md"
                : "Using starter rotation"}
            </span>
            <span className="text-slate-400">{plan.wasteSavingsNote}</span>
          </div>
        )}

        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {statusMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}
      </section>

      {!plan ? (
        <section className="bento-card p-8 text-center">
          <p className="text-sm text-slate-300">
            Click <strong>Generate Weekly Plan</strong> to pull your proven
            meals from <code className="font-mono text-cyan-300">wiki/Meal Planning.md</code>{" "}
            and build a batch-cooked 7-day plan + Lidl UK shopping list.
          </p>
        </section>
      ) : (
        <div className="grid gap-4 xl:grid-cols-12">
          {/* 7-Day Interactive Schedule */}
          <section className="bento-card p-5 xl:col-span-7">
            <h3 className="mb-3 text-sm font-semibold text-white">
              {plan.weekLabel}
            </h3>
            <div className="space-y-2.5">
              {plan.days.map((d) => {
                const isLocked = Boolean(lockedDays[d.day]);
                return (
                  <div
                    key={d.day}
                    className={`rounded-xl border p-3 transition ${
                      isLocked
                        ? "border-cyan-500/40 bg-cyan-500/5"
                        : "border-slate-800/80 bg-[#0b0e14]/80"
                    }`}
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold uppercase tracking-wider text-cyan-300">
                          {d.day}
                        </span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                            d.source === "new"
                              ? "bg-purple-500/15 text-purple-300"
                              : "bg-slate-800 text-slate-400"
                          }`}
                        >
                          {d.source === "new" ? "New Idea" : "Vault Fav"}
                        </span>
                        {d.batchNote && (
                          <span className="font-mono text-[10px] text-emerald-300">
                            · {d.batchNote}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => toggleLock(d)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition ${
                            isLocked
                              ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-200"
                              : "border-slate-800 bg-[#141821] text-slate-400 hover:text-white"
                          }`}
                        >
                          {isLocked ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <Unlock className="h-3 w-3" />
                          )}
                          {isLocked ? "Locked" : "Lock"}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSwap(d.day, "dinner")}
                          disabled={isLocked || swappingDay !== null}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#141821] px-2 py-1 text-[11px] text-slate-300 transition hover:border-purple-400/40 hover:text-white disabled:opacity-40"
                        >
                          <RefreshCw
                            className={`h-3 w-3 ${
                              swappingDay === `${d.day}-dinner`
                                ? "animate-spin text-purple-400"
                                : ""
                            }`}
                          />
                          Swap Dinner
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2 text-xs sm:grid-cols-2">
                      <div>
                        <label className="mb-0.5 block font-mono text-[10px] uppercase text-slate-500">
                          Lunch
                        </label>
                        <input
                          type="text"
                          value={d.lunch}
                          placeholder="Add lunch..."
                          onChange={(e) =>
                            updateDayField(d.day, "lunch", e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-600 outline-none transition focus:border-cyan-400/50"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block font-mono text-[10px] uppercase text-slate-500">
                          Dinner
                        </label>
                        <input
                          type="text"
                          value={d.dinner}
                          placeholder="Add dinner..."
                          onChange={(e) =>
                            updateDayField(d.day, "dinner", e.target.value)
                          }
                          className="w-full rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1.5 text-xs font-medium text-white placeholder-slate-600 outline-none transition focus:border-cyan-400/50"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={d.batchNote}
                          placeholder="Batch / leftover note (optional)..."
                          onChange={(e) =>
                            updateDayField(d.day, "batchNote", e.target.value)
                          }
                          className="w-full rounded-lg border border-transparent bg-slate-900/40 px-2.5 py-1 font-mono text-[11px] text-emerald-300 placeholder-slate-600 outline-none transition hover:border-slate-800 focus:border-emerald-400/40 focus:bg-[#0b0e14]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Lidl UK Aisle-Ordered Shopping List */}
          <section className="bento-card bento-card-purple p-5 xl:col-span-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-purple-400" />
                <h3 className="text-sm font-semibold text-white">
                  Lidl UK Shopping List
                </h3>
              </div>
              <button
                type="button"
                onClick={handleCopyShoppingList}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b0e14] px-2.5 py-1 text-xs text-slate-300 transition hover:border-purple-400/40 hover:text-white"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied!" : "Copy Unchecked"}
              </button>
            </div>
            <p className="mb-3 text-[11px] text-slate-400">
              Tap items you already have in the pantry to cross them off before
              copying.
            </p>

            <div className="space-y-3">
              {plan.lidlShoppingList.map((aisle) => (
                <div
                  key={aisle.aisle}
                  className="rounded-xl border border-slate-800/80 bg-[#0b0e14]/80 p-3"
                >
                  <p className="mb-2 font-mono text-[11px] font-semibold text-purple-300">
                    {aisle.aisle}
                  </p>
                  <ul className="space-y-1.5">
                    {aisle.items.map((item) => {
                      const key = `${aisle.aisle}::${item}`;
                      const done = Boolean(checkedItems[key]);
                      return (
                        <li key={key}>
                          <label className="flex cursor-pointer items-start gap-2 text-xs">
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() =>
                                setCheckedItems((p) => ({
                                  ...p,
                                  [key]: !p[key],
                                }))
                              }
                              className="mt-0.5 rounded border-slate-600 bg-slate-900 accent-cyan-400"
                            />
                            <span
                              className={
                                done
                                  ? "text-slate-500 line-through"
                                  : "text-slate-200"
                              }
                            >
                              {item}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
