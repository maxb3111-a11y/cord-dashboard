"use client";

import { useEffect, useState } from "react";
import { CalendarDays, UtensilsCrossed, Check, Loader2 } from "lucide-react";
import type { CalendarEvent, DayMeals } from "@/lib/types";

export function ScheduleWidget({ events }: { events: CalendarEvent[] }) {
  return (
    <section className="bento-card area-schedule flex flex-col p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-purple-400" />
          <h2 className="text-sm font-semibold text-white">
            Today&apos;s Schedule
          </h2>
        </div>
        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
          {events.length} event{events.length === 1 ? "" : "s"}
        </span>
      </div>

      {events.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-500">
          No events scheduled today.
        </p>
      ) : (
        <div className="space-y-2.5">
          {events.map((ev) => (
            <div
              key={ev.id}
              className="flex items-start gap-3 rounded-xl border border-slate-800/80 bg-[#0b0e14]/70 p-3"
            >
              <div className="shrink-0 rounded-lg bg-purple-500/15 px-2 py-1 font-mono text-[11px] text-purple-200 tabular-nums">
                {ev.start}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {ev.title}
                </p>
                {ev.location && (
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {ev.location}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function MealsWidget({
  meals,
  onUpdated,
}: {
  meals: { today: DayMeals; tomorrow: DayMeals };
  onUpdated?: () => void;
}) {
  const [draft, setDraft] = useState(meals);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(meals);
  }, [meals]);

  async function saveSlot(
    dayKey: "today" | "tomorrow",
    slot: "breakfast" | "lunch" | "dinner",
    value: string
  ) {
    const trimmed = value.trim();
    const orig = (meals[dayKey][slot] || "").trim();
    if (trimmed === orig || (!trimmed && orig === "Not planned")) return;

    const key = `${dayKey}-${slot}`;
    setSavingKey(key);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_slot",
          mealDay: dayKey,
          mealSlot: slot,
          title: trimmed,
        }),
      });
      if (res.ok) {
        setSavedMsg("Saved to C.O.R.D. & Obsidian");
        setTimeout(() => setSavedMsg(null), 2500);
        onUpdated?.();
      }
    } finally {
      setSavingKey(null);
    }
  }

  return (
    <section className="bento-card area-meals flex flex-col p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UtensilsCrossed className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-white">
            Meals &amp; Routine
          </h2>
        </div>
        {savingKey ? (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-cyan-300">
            <Loader2 className="h-3 w-3 animate-spin" />
            Saving...
          </span>
        ) : savedMsg ? (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
            <Check className="h-3 w-3" />
            {savedMsg}
          </span>
        ) : (
          <span className="font-mono text-[10px] text-slate-500">
            Click to edit
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {(
          [
            ["today", draft.today],
            ["tomorrow", draft.tomorrow],
          ] as const
        ).map(([dayKey, day]) => (
          <div
            key={dayKey}
            className="rounded-xl border border-slate-800/80 bg-[#0b0e14]/70 p-3"
          >
            <p className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              {day.dayLabel}
            </p>
            <div className="space-y-2 text-xs">
              {(["breakfast", "lunch", "dinner"] as const).map((slot) => {
                const rawVal = day[slot] === "Not planned" ? "" : day[slot];
                return (
                  <div key={slot}>
                    <label className="mb-0.5 block text-[10px] capitalize text-slate-500">
                      {slot}
                    </label>
                    <input
                      type="text"
                      aria-label={`${day.dayLabel} ${slot}`}
                      value={rawVal}
                      placeholder="Not planned"
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [dayKey]: {
                            ...prev[dayKey],
                            [slot]: e.target.value,
                          },
                        }))
                      }
                      onBlur={(e) => saveSlot(dayKey, slot, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.currentTarget.blur();
                        }
                      }}
                      className="w-full rounded-lg border border-transparent bg-slate-900/60 px-2 py-1 text-xs text-slate-100 placeholder-slate-600 outline-none transition hover:border-slate-700 focus:border-cyan-400/50 focus:bg-[#0b0e14]"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
