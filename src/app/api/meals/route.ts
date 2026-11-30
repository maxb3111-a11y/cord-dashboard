import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { postCordAction } from "@/lib/cord-api";
import { appendToDailyNote, isVaultConfigured } from "@/lib/github-vault";
import {
  generateVaultMealPlan,
  saveMealPlanToObsidian,
  type PlannedDay,
  type WeeklyMealPlan,
} from "@/lib/meal-planner";

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "generate" | "save" | "update_slot";
    lockedDays?: Record<string, PlannedDay>;
    swapRequest?: { day: string; slot: "lunch" | "dinner"; note?: string };
    existingPlan?: WeeklyMealPlan | null;
    plan?: WeeklyMealPlan;
    mealDay?: "today" | "tomorrow";
    mealSlot?: "breakfast" | "lunch" | "dinner";
    title?: string;
  };

  try {
    if (body.action === "update_slot" && body.mealDay && body.mealSlot) {
      const cleanTitle = String(body.title || "").trim();
      const cordRes = await postCordAction("set_meal", {
        title: cleanTitle || "Not planned",
        mealDay: body.mealDay,
        mealSlot: body.mealSlot,
      });

      let obsidianPath: string | undefined;
      if (cleanTitle && isVaultConfigured()) {
        const slotLabel =
          body.mealSlot.charAt(0).toUpperCase() + body.mealSlot.slice(1);
        const dayOffset = body.mealDay === "tomorrow" ? 1 : 0;
        const vRes = await appendToDailyNote(
          "Meals",
          `- **${slotLabel}:** ${cleanTitle}`,
          dayOffset
        );
        if (vRes.ok) obsidianPath = vRes.path;
      }

      return NextResponse.json({
        ok: cordRes.ok,
        obsidianPath,
        error: cordRes.error,
      });
    }

    if (body.action === "save" && body.plan) {
      const saveRes = await saveMealPlanToObsidian(body.plan);

      // Also sync Today's lunch/dinner to C.O.R.D. Meals widget if matching weekday exists
      const weekday = new Date().toLocaleDateString("en-GB", {
        weekday: "long",
      });
      const todayPlan = body.plan.days.find(
        (d) => d.day.toLowerCase() === weekday.toLowerCase()
      );
      if (todayPlan) {
        await Promise.all([
          postCordAction("set_meal", {
            title: todayPlan.lunch,
            mealDay: "today",
            mealSlot: "lunch",
          }),
          postCordAction("set_meal", {
            title: todayPlan.dinner,
            mealDay: "today",
            mealSlot: "dinner",
          }),
        ]);
      }

      return NextResponse.json(saveRes, { status: saveRes.ok ? 200 : 500 });
    }

    const result = await generateVaultMealPlan({
      lockedDays: body.lockedDays,
      swapRequest: body.swapRequest,
      existingPlan: body.existingPlan,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Meal planner error",
      },
      { status: 500 }
    );
  }
}
