"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Check,
  GripVertical,
  Zap,
  Hourglass,
  CalendarPlus,
  Trophy,
  Sparkles,
} from "lucide-react";
import type { TaskItem } from "@/lib/types";

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
const SPARK_COLORS = ["#22d3ee", "#34d399", "#a855f7", "#fbbf24"];

function getTodayCounterKey(): string {
  return `cord_done_today_${new Date().toISOString().slice(0, 10)}`;
}

function getNextQuarterSlot(): { startIso: string; timeLabel: string } {
  const now = new Date();
  const rounded = Math.ceil((now.getMinutes() + 10) / 15) * 15;
  const start = new Date(now);
  start.setMinutes(rounded, 0, 0);
  const timeLabel = start.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Europe/London",
  });
  return { startIso: start.toISOString(), timeLabel };
}

function SortableTaskRow({
  task,
  rank,
  completing,
  onComplete,
  onScheduleToday,
  scheduledTime,
}: {
  task: TaskItem;
  rank: number;
  completing: boolean;
  onComplete: (task: TaskItem) => void;
  onScheduleToday: (task: TaskItem) => void;
  scheduledTime?: string;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{
        opacity: completing ? 0.65 : 1,
        scale: completing ? 0.985 : 1,
        y: 0,
      }}
      exit={{ opacity: 0, x: 24, scale: 0.96, transition: { duration: 0.18, ease: "easeOut" } }}
      className={`group relative flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 transition duration-150 ${
        completing
          ? "border-emerald-400/60 bg-emerald-500/15"
          : isDragging
            ? "z-20 border-cyan-400/60 bg-[#1a2232] shadow-xl shadow-cyan-500/10"
            : "border-slate-800/80 bg-[#0b0e14]/70 hover:border-slate-700"
      }`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
          className="cursor-grab touch-none rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-slate-300 active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>

        <div className="relative flex items-center justify-center">
          <button
            type="button"
            onClick={() => onComplete(task)}
            disabled={completing}
            aria-label={`Complete ${task.title}`}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition duration-150 active:scale-[0.9] ${
              completing
                ? "border-emerald-400 bg-emerald-400 text-slate-950 scale-110"
                : "border-slate-600 text-transparent hover:border-emerald-400 hover:bg-emerald-400/15 hover:text-emerald-300"
            }`}
          >
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          </button>

          {/* GPU-composited celebratory spark burst */}
          {completing &&
            SPARK_ANGLES.map((deg, i) => {
              const rad = (deg * Math.PI) / 180;
              const dx = Math.cos(rad) * 20;
              const dy = Math.sin(rad) * 20;
              return (
                <motion.span
                  key={deg}
                  initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  animate={{ opacity: 0, x: dx, y: dy, scale: 0.2 }}
                  transition={{ duration: 0.34, ease: "easeOut" }}
                  style={{ backgroundColor: SPARK_COLORS[i % SPARK_COLORS.length] }}
                  className="pointer-events-none absolute h-1.5 w-1.5 rounded-full"
                />
              );
            })}
        </div>

        <span className="shrink-0 rounded-md bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300 tabular-nums">
          {task.estimatedMinutes}m
        </span>

        <span
          className={`truncate text-sm transition ${
            completing ? "text-emerald-200 line-through" : "text-slate-100"
          }`}
        >
          {task.title}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => onScheduleToday(task)}
          disabled={Boolean(scheduledTime) || completing}
          title="Add to Today's Schedule"
          aria-label={`Add ${task.title} to today's schedule`}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition active:scale-[0.95] ${
            scheduledTime
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
              : "border-slate-800 bg-[#141821] text-slate-400 hover:border-purple-400/50 hover:text-purple-200"
          }`}
        >
          {scheduledTime ? (
            <>
              <Check className="h-3 w-3" />
              {scheduledTime}
            </>
          ) : (
            <>
              <CalendarPlus className="h-3 w-3 text-purple-400" />
              <span className="hidden sm:inline">Today</span>
            </>
          )}
        </button>

        <span className="shrink-0 rounded-full border border-slate-800 bg-[#141821] px-2 py-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
          #{rank}
        </span>
      </div>
    </motion.div>
  );
}

export function TasksWidget({
  initialTasks,
  waitingTasks,
  onMutate,
  onScheduleOptimistic,
  maxVisible,
  onViewAll,
}: {
  initialTasks: TaskItem[];
  waitingTasks: TaskItem[];
  onMutate: () => void;
  onScheduleOptimistic?: (title: string, timeLabel: string) => void;
  maxVisible?: number;
  onViewAll?: () => void;
}) {
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [tab, setTab] = useState<"active" | "waiting">("active");
  const [expanded, setExpanded] = useState(false);
  const [learnNote, setLearnNote] = useState<string | null>(null);
  const [completingIds, setCompletingIds] = useState<Record<string, boolean>>({});
  const [scheduledMap, setScheduledMap] = useState<Record<string, string>>({});
  const [doneToday, setDoneToday] = useState(0);
  const [achievement, setAchievement] = useState<string | null>(null);

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(getTodayCounterKey()) || "0");
      if (Number.isFinite(saved) && saved > 0) setDoneToday(saved);
    } catch {}
  }, []);

  const visibleTasks =
    maxVisible && !expanded ? tasks.slice(0, maxVisible) : tasks;
  const hiddenCount =
    maxVisible && !expanded ? Math.max(0, tasks.length - maxVisible) : 0;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    })
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = tasks.findIndex((t) => t.id === active.id);
    const newIdx = tasks.findIndex((t) => t.id === over.id);
    if (oldIdx === -1 || newIdx === -1) return;

    const movedItem = tasks[oldIdx];
    const reordered = arrayMove(tasks, oldIdx, newIdx);
    setTasks(reordered);

    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder",
        orderedIds: reordered.map((t) => t.id),
        movedTask: movedItem
          ? {
              title: movedItem.title,
              fromRank: oldIdx + 1,
              toRank: newIdx + 1,
            }
          : undefined,
      }),
    });
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      if (json.learned) {
        setLearnNote(
          `Learned priority preference (#${oldIdx + 1} → #${newIdx + 1})`
        );
        setTimeout(() => setLearnNote(null), 3500);
      }
    }
  }

  function handleComplete(task: TaskItem) {
    if (completingIds[task.id]) return;

    // 1. Trigger instant celebratory burst + increment daily streak
    setCompletingIds((prev) => ({ ...prev, [task.id]: true }));
    const nextDone = doneToday + 1;
    setDoneToday(nextDone);
    try {
      localStorage.setItem(getTodayCounterKey(), String(nextDone));
    } catch {}

    setAchievement(
      `Nice! Cleared "${task.title}" (+${task.estimatedMinutes}m · ${nextDone} done today)`
    );
    setTimeout(() => setAchievement(null), 4000);

    // 2. Smoothly remove after brief celebration pulse
    setTimeout(() => {
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      setCompletingIds((prev) => {
        const next = { ...prev };
        delete next[task.id];
        return next;
      });
    }, 320);

    // 3. Fire backend completion asynchronously
    fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete", taskId: task.id }),
    })
      .then(() => onMutate())
      .catch(() => {});
  }

  function handleScheduleToday(task: TaskItem) {
    // Optimistic 0ms UI update
    const { startIso, timeLabel } = getNextQuarterSlot();
    setScheduledMap((prev) => ({ ...prev, [task.id]: timeLabel }));
    onScheduleOptimistic?.(task.title, timeLabel);
    setLearnNote(`Scheduled "${task.title}" at ${timeLabel} (syncing...)`);

    fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "schedule_today",
        taskId: task.id,
        title: task.title,
        estimatedMinutes: task.estimatedMinutes,
        startIso,
        timeLabel,
      }),
    })
      .then((res) => {
        if (res.ok) {
          setLearnNote(`Added "${task.title}" to Calendar & Obsidian (${timeLabel})`);
          setTimeout(() => setLearnNote(null), 3500);
          onMutate();
        } else {
          setScheduledMap((prev) => {
            const next = { ...prev };
            delete next[task.id];
            return next;
          });
          setLearnNote("Could not sync schedule — tap Today to retry.");
        }
      })
      .catch(() => {
        setScheduledMap((prev) => {
          const next = { ...prev };
          delete next[task.id];
          return next;
        });
        setLearnNote("Network error scheduling task.");
      });
  }

  return (
    <section className="bento-card area-tasks flex flex-col p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-white">
            Prioritised Tasks
          </h2>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300 tabular-nums">
            {tasks.length}
          </span>
          {doneToday > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300 tabular-nums">
              <Trophy className="h-3 w-3" />
              {doneToday} done today
            </span>
          )}
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0b0e14] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setTab("active")}
            className={`rounded-md px-2.5 py-1 font-medium transition ${
              tab === "active"
                ? "bg-slate-800 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Top Focus
          </button>
          <button
            type="button"
            onClick={() => setTab("waiting")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
              tab === "waiting"
                ? "bg-slate-800 text-amber-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Hourglass className="h-3 w-3" />
            Waiting ({waitingTasks.length})
          </button>
        </div>
      </div>

      {/* Achievement Banner */}
      <AnimatePresence>
        {achievement && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-gradient-to-r from-emerald-500/15 via-cyan-500/10 to-purple-500/15 px-3 py-2 text-xs font-medium text-emerald-200"
          >
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-300" />
            <span className="truncate">{achievement}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {tab === "active" ? (
        tasks.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
            All caught up — drop a task in Quick Capture above.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={visibleTasks.map((t) => t.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {visibleTasks.map((task, idx) => (
                    <SortableTaskRow
                      key={task.id}
                      task={task}
                      rank={idx + 1}
                      completing={Boolean(completingIds[task.id])}
                      onComplete={handleComplete}
                      onScheduleToday={handleScheduleToday}
                      scheduledTime={scheduledMap[task.id]}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </SortableContext>
          </DndContext>
        )
      ) : waitingTasks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
          Nothing pending in @waiting.
        </p>
      ) : (
        <div className="space-y-2">
          {waitingTasks.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-sm text-amber-100"
            >
              <span className="truncate">{w.title}</span>
              <span className="font-mono text-[10px] uppercase text-amber-400">
                @waiting
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === "active" && hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => (onViewAll ? onViewAll() : setExpanded(true))}
          className="mt-3 w-full rounded-xl border border-cyan-500/25 bg-cyan-500/10 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20 active:scale-[0.98]"
        >
          View {hiddenCount} more tasks →
        </button>
      )}

      <p className="mt-3 font-mono text-[11px] text-slate-500">
        {learnNote ? (
          <span className="text-emerald-300">{learnNote}</span>
        ) : (
          "Drag handles to reprioritise · AI learns your order for future tasks"
        )}
      </p>
    </section>
  );
}
