import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { postCordAction } from "@/lib/cord-api";
import { recordPriorityMove } from "@/lib/priority-memory";

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "complete" | "reorder";
    taskId?: string;
    orderedIds?: string[];
    movedTask?: { title: string; fromRank: number; toRank: number };
  };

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
