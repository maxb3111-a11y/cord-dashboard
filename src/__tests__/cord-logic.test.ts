import { describe, expect, it } from "vitest";
import { validateMealPlanGuardrails, type WeeklyMealPlan } from "@/lib/meal-planner";
import { fallbackClassify } from "@/lib/gemini-router";
import { extractStandaloneVideoUrls } from "@/lib/video-url";
import { filterTasks } from "@/lib/task-filters";
import { findSpellingSuggestions, applySpellingFix } from "@/lib/spellcheck";
import type { TaskItem } from "@/lib/types";

function makePlan(overrides?: Partial<WeeklyMealPlan>): WeeklyMealPlan {
  return {
    weekLabel: "Week of 2026-12-14",
    wasteSavingsNote: "Shared onions and peppers.",
    days: [
      { day: "Monday", lunch: "Quiche & salad", dinner: "Chilli", batchNote: "Batch", source: "vault" },
      { day: "Thursday", lunch: "Thai noodle soup", dinner: "Fajitas", batchNote: "Batch", source: "vault" },
    ],
    lidlShoppingList: [
      { aisle: "1. Fruit & Veg (Produce)", items: ["White onions", "Mixed peppers"] },
    ],
    ...overrides,
  };
}

describe("meal-planner guardrails", () => {
  it("accepts a clean meal plan", () => {
    expect(() => validateMealPlanGuardrails(makePlan())).not.toThrow();
  });

  it("blocks mushy peas in meals", () => {
    const bad = makePlan({
      days: [{ day: "Friday", lunch: "Soup", dinner: "Fish, chips & mushy peas", batchNote: "", source: "new" }],
    });
    expect(() => validateMealPlanGuardrails(bad)).toThrow(/mushy peas/i);
  });

  it("blocks mushy peas in shopping list", () => {
    const bad = makePlan({
      lidlShoppingList: [{ aisle: "5. Tins", items: ["Mushy Peas (1 tin)"] }],
    });
    expect(() => validateMealPlanGuardrails(bad)).toThrow(/mushy peas/i);
  });

  it("blocks Ella's Lunch on Thursday", () => {
    const bad = makePlan({
      days: [{ day: "Thursday", lunch: "Ella's Lunch — quiche", dinner: "Curry", batchNote: "", source: "vault" }],
    });
    expect(() => validateMealPlanGuardrails(bad)).toThrow(/Thursday/i);
  });
});

describe("gemini-router fallbackClassify", () => {
  it("classifies email drafts, meals, events, notes, and tasks", () => {
    expect(fallbackClassify("Email Sam about marina renewal")[0].actionType).toBe("EMAIL_DRAFT");
    const meal = fallbackClassify("Tomorrow dinner: halloumi chorizo pasta")[0];
    expect(meal.actionType).toBe("MEAL_PLAN");
    expect(meal.mealDay).toBe("tomorrow");
    expect(meal.mealSlot).toBe("dinner");
    expect(fallbackClassify("Dentist appointment tomorrow at 14:30")[0].actionType).toBe("EVENT");
    expect(fallbackClassify("Idea: one main control panel")[0].actionType).toBe("IDEA_NOTE");
    expect(fallbackClassify("Fix leaky kitchen tap")[0].actionType).toBe("TASK");
  });
});

describe("video URL extraction", () => {
  it("detects standalone YouTube, TikTok, and Instagram Reel links", () => {
    expect(extractStandaloneVideoUrls("https://youtu.be/Q6LR0mXArIQ.")).toEqual([
      "https://youtu.be/Q6LR0mXArIQ",
    ]);
    expect(extractStandaloneVideoUrls("https://www.youtube.com/shorts/A91zKbEq4Mg")).toEqual([
      "https://www.youtube.com/shorts/A91zKbEq4Mg",
    ]);
    expect(extractStandaloneVideoUrls("https://vm.tiktok.com/ZGd4gPBCb/")).toEqual([
      "https://vm.tiktok.com/ZGd4gPBCb/",
    ]);
    expect(extractStandaloneVideoUrls("https://www.instagram.com/reel/DgX5nMbIYA2/")).toEqual([
      "https://www.instagram.com/reel/DgX5nMbIYA2/",
    ]);
  });

  it("skips unsupported TikTok photo slideshows and long prose notes", () => {
    expect(
      extractStandaloneVideoUrls("https://www.tiktok.com/@maseholtz/photo/7702548539745799457")
    ).toEqual([]);
    expect(
      extractStandaloneVideoUrls(
        "Here is a long research note with lots of context and takeaways that should be routed as an idea note rather than bare video: https://youtu.be/Q6LR0mXArIQ"
      )
    ).toEqual([]);
  });
});

describe("task filtering", () => {
  const sample: TaskItem[] = [
    { id: "1", title: "Reply to Sam", estimatedMinutes: 5, priority: 1 },
    { id: "2", title: "Order Lidl groceries", estimatedMinutes: 15, priority: 2 },
    { id: "3", title: "Review homelab backups", estimatedMinutes: 30, priority: 3 },
    { id: "4", title: "Refactor dashboard router", estimatedMinutes: 60, priority: 4 },
  ];

  it("filters by duration bucket and search query", () => {
    expect(filterTasks(sample, { query: "", duration: "all" })).toHaveLength(4);
    expect(filterTasks(sample, { query: "", duration: "quick" }).map((t) => t.id)).toEqual(["1", "2"]);
    expect(filterTasks(sample, { query: "", duration: "focus" }).map((t) => t.id)).toEqual(["3"]);
    expect(filterTasks(sample, { query: "", duration: "deep" }).map((t) => t.id)).toEqual(["4"]);
    expect(filterTasks(sample, { query: "homelab", duration: "all" }).map((t) => t.id)).toEqual(["3"]);
    expect(filterTasks(sample, { query: "sam", duration: "deep" })).toEqual([]);
  });
});

describe("Quick Capture live spellcheck", () => {
  it("flags common typos, preserves capitalization, ignores URLs, and applies fixes", () => {
    const input = "Idea nightly injest on sever https://example.com/injest tommorow";
    const suggestions = findSpellingSuggestions(input);
    expect(suggestions.map((s) => `${s.word}->${s.suggestion}`)).toEqual([
      "injest->ingest",
      "sever->server",
      "tommorow->tomorrow",
    ]);

    const fixed = applySpellingFix(input, suggestions[0]);
    expect(fixed).toContain("nightly ingest on sever");
    expect(findSpellingSuggestions("Paln theb")[0].suggestion).toBe("Plan");
  });
});
