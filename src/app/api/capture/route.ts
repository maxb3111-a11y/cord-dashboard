import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { postCordAction } from "@/lib/cord-api";
import { classifyCaptureWithGemini } from "@/lib/gemini-router";
import { getPriorityMemoryPrompt } from "@/lib/priority-memory";
import {
  appendToDailyNote,
  createCaptureNote,
  isVaultConfigured,
  writeVaultFile,
} from "@/lib/github-vault";
import type { CaptureRouteResult } from "@/lib/types";

const VIDEO_URL_RE =
  /https?:\/\/(?:www\.|m\.|vm\.|vt\.)?(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/|tiktok\.com\/|instagram\.com\/(?:reel|reels|p)\/)[^\s<>"']+/gi;

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    text?: string;
    imageBase64?: string;
    imageMimeType?: string;
  };

  const text = String(body.text || "").trim();
  if (!text && !body.imageBase64) {
    return NextResponse.json(
      { ok: false, error: "Provide text or an image to capture." },
      { status: 400 }
    );
  }

  // Zero-token fast path: queue standalone YouTube/TikTok/Instagram Reels links directly
  if (!body.imageBase64) {
    const rawMatches = text.match(VIDEO_URL_RE) || [];
    const videoUrls = Array.from(
      new Set(rawMatches.map((u) => u.replace(/[.,);\]]+$/, "")))
    );
    let remainder = text;
    for (const u of videoUrls) remainder = remainder.replace(u, "");
    if (videoUrls.length > 0 && remainder.trim().length < 40) {
      const queuedResults: CaptureRouteResult[] = [];
      for (const url of videoUrls) {
        const jobId = `vid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const qPath = `raw-sources/video-queue/${jobId}.json`;
        const payload = JSON.stringify(
          { jobId, url, createdAt: new Date().toISOString(), status: "QUEUED" },
          null,
          2
        );
        const wRes = await writeVaultFile(
          qPath,
          payload,
          `C.O.R.D. dashboard: queue video ${jobId}`
        );
        queuedResults.push({
          actionType: "IDEA_NOTE",
          title: url,
          destinations: wRes.ok ? [`Video Queue (${qPath})`] : [],
          status: wRes.ok ? "ok" : "partial",
          message: wRes.ok
            ? "Queued for zero-token video capture (yt-dlp + ffmpeg)"
            : wRes.error || "Failed to queue video",
        });
      }
      return NextResponse.json({ ok: true, results: queuedResults });
    }
  }

  const priorityMemoryPrompt = await getPriorityMemoryPrompt();
  const items = await classifyCaptureWithGemini({
    text,
    imageBase64: body.imageBase64,
    imageMimeType: body.imageMimeType,
    priorityMemoryPrompt,
  });

  const results: CaptureRouteResult[] = [];
  const vaultLive = isVaultConfigured();

  for (const item of items) {
    const destinations: string[] = [];
    const errors: string[] = [];

    if (item.actionType === "TASK") {
      const dueStr = item.dueDateIso ? ` (due ${item.dueDateIso.slice(0, 10)})` : "";
      const cordRes = await postCordAction("create_task", {
        title: item.title,
        details: item.details,
        estimatedMinutes: item.estimatedMinutes || 10,
        dueDateIso: item.dueDateIso || null,
      });
      if (cordRes.ok) {
        destinations.push(cordRes.demo ? "Google Tasks (preview)" : "Google Tasks");
      } else if (cordRes.error) {
        errors.push(cordRes.error);
      }

      if (vaultLive) {
        const vRes = await appendToDailyNote(
          "Vault / Project Tasks Captured Today",
          `- [ ] ${item.title}${dueStr} #task`
        );
        if (vRes.ok) destinations.push(`Obsidian (${vRes.path})`);
        else if (vRes.error) errors.push(vRes.error);
      } else {
        destinations.push("Obsidian daily note (preview)");
      }
    } else if (item.actionType === "EMAIL_DRAFT") {
      const cordRes = await postCordAction("create_draft", {
        recipientEmail: item.recipientEmail || "",
        title: item.title,
        details: item.details,
      });
      if (cordRes.ok) {
        destinations.push(cordRes.demo ? "Gmail Draft (preview)" : "Gmail Draft");
      } else if (cordRes.error) {
        errors.push(cordRes.error);
      }
    } else if (item.actionType === "EVENT") {
      const cordRes = await postCordAction("create_event", {
        title: item.title,
        details: item.details,
        dueDateIso: item.dueDateIso || null,
        endTimeIso: item.endTimeIso || null,
      });
      if (cordRes.ok) {
        destinations.push(
          cordRes.demo ? "Google Calendar (preview)" : "Google Calendar"
        );
      } else if (cordRes.error) {
        errors.push(cordRes.error);
      }

      if (vaultLive) {
        const timeLabel = item.dueDateIso ? `${item.dueDateIso.slice(11, 16)} — ` : "";
        const vRes = await appendToDailyNote(
          "Events & Schedule",
          `- ${timeLabel}**${item.title}**${item.details ? `: ${item.details}` : ""}`
        );
        if (vRes.ok) destinations.push(`Obsidian (${vRes.path})`);
        else if (vRes.error) errors.push(vRes.error);
      } else {
        destinations.push("Obsidian daily note (preview)");
      }
    } else if (item.actionType === "IDEA_NOTE") {
      if (vaultLive) {
        const vRes = await createCaptureNote({
          title: item.title,
          details: item.details,
          tags: item.tags,
          rawText: text,
          folder: item.folder || "raw-sources/cord-captures",
          cordCategory: item.cordCategory,
          intent: item.intent,
        });
        if (vRes.ok) destinations.push(`Obsidian (${vRes.path})`);
        else if (vRes.error) errors.push(vRes.error);
      } else {
        destinations.push("Obsidian raw-sources/cord-captures/ (preview)");
      }
    } else if (item.actionType === "MEAL_PLAN") {
      const mealDay = item.mealDay === "tomorrow" ? "tomorrow" : "today";
      const mealSlot = item.mealSlot || "dinner";
      const slotLabel =
        mealSlot.charAt(0).toUpperCase() + mealSlot.slice(1).toLowerCase();

      const cordRes = await postCordAction("set_meal", {
        title: item.title,
        mealDay,
        mealSlot,
      });
      if (cordRes.ok) {
        destinations.push(cordRes.demo ? "Meal Plan (preview)" : "Meal Plan");
      } else if (cordRes.error) {
        errors.push(cordRes.error);
      }

      if (vaultLive) {
        const dayOffset = mealDay === "tomorrow" ? 1 : 0;
        const vRes = await appendToDailyNote(
          "Meals",
          `- **${slotLabel}:** ${item.title}`,
          dayOffset
        );
        if (vRes.ok) destinations.push(`Obsidian (${vRes.path})`);
        else if (vRes.error) errors.push(vRes.error);
      } else {
        destinations.push("Obsidian daily note (preview)");
      }
    }

    results.push({
      actionType: item.actionType,
      title: item.title,
      destinations,
      status:
        errors.length > 0
          ? "partial"
          : destinations.some((d) => d.includes("(preview)"))
            ? "demo"
            : "ok",
      message:
        errors.length > 0
          ? errors.join("; ")
          : `Routed to ${destinations.join(" + ")}`,
    });
  }

  return NextResponse.json({ ok: true, results });
}
