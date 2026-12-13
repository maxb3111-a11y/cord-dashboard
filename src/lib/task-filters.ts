import type { TaskItem } from "./types";

export type DurationFilter = "all" | "quick" | "focus" | "deep";

export function filterTasks(
  tasks: TaskItem[],
  opts: { query: string; duration: DurationFilter }
): TaskItem[] {
  const q = opts.query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (opts.duration === "quick" && task.estimatedMinutes > 15) return false;
    if (
      opts.duration === "focus" &&
      (task.estimatedMinutes <= 15 || task.estimatedMinutes > 45)
    ) {
      return false;
    }
    if (opts.duration === "deep" && task.estimatedMinutes <= 45) return false;
    if (q && !task.title.toLowerCase().includes(q)) return false;
    return true;
  });
}
