import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { postCordAction } from "@/lib/cord-api";
import { appendToDailyNote, isVaultConfigured } from "@/lib/github-vault";
import { recordPriorityMove } from "@/lib/priority-memory";

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "complete" | "reorder" | "schedule_today";
    taskId?: string;
    title?: string;
    estimatedMinutes?: number;
    orderedIds?: string[];
    movedTask?: { title: string; fromRank: number; toRank: number };
  };

  if (body.action === "schedule_today" && body.title) {
    // Pick the next clean 15-minute slot from now
    const now = new Date();
    const mins = now.getMinutes();
    const rounded = Math.ceil((mins + 10) / 15) * 15;
    const start = new Date(now);
    start.setMinutes(rounded, 0, 0);

    const durationMins = Math.max(15, Number(body.estimatedMinutes) || 15);
    const end = new Date(start.getTime() + durationMins * 60_000);
    const timeLabel = start.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Europe/London",
    });

    const cordRes = await postCordAction("create_event", {
      title: body.title,
      details: `Scheduled from C.O.R.D. Tasks (${durationMins}m)`,
      dueDateIso: start.toISOString(),
      endTimeIso: end.toISOString(),
    });

    if (isVaultConfigured()) {
      await appendToDailyNote(
        "Events & Schedule",
        `- ${timeLabel} — **${body.title}** (${durationMins}m)`
      );
    }

    return NextResponse.json({
      ok: cordRes.ok,
      timeLabel,
      error: cordRes.error,
    });
  }

  if (body.action === "complete" && body.taskId) {
    const res = await postCordAction("complete_task", { taskId: body.taskId });
    return NextResponse.json(res);
  }

  if (body.action === "reorder" && Array.isArray(body.orderedIds)) {
    const [cordRes, memRes] = await Promise.all([
      postCordAction("reorder_tasks", { orderedIds: body.orderedIds }),
      body.movedTask
        ? recordPriorityMove(body.movedTask)
        : Promise.resolve({ ok: false, count: 0 }),
    ]);
    return NextResponse.json({
      ...cordRes,
      learned: memRes.ok,
      memoryCount: memRes.count,
    });
  }

  return NextResponse.json(
    { ok: false, error: "Unsupported task action" },
    { status: 400 }
  );
}
