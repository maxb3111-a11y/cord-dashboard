import { readVaultFile, writeVaultFile, getTodayDateStr } from "./github-vault";

export interface PlannedDay {
  day: string;
  lunch: string;
  dinner: string;
  batchNote: string;
  source: "vault" | "new";
}

export interface ShoppingAisle {
  aisle: string;
  items: string[];
}

export interface WeeklyMealPlan {
  weekLabel: string;
  days: PlannedDay[];
  lidlShoppingList: ShoppingAisle[];
  wasteSavingsNote: string;
}

const FALLBACK_HISTORY = `
Recurring favourites:
- Quiche & salad (2-day lunch), Sausage rolls & salad (2-day lunch), Thai noodle soup (lunch)
- Chilli & jacket potato (batch -> next-day lunch with rice)
- Spetsifai & chips (batch -> Friday WFH lunch)
- Fajitas (batch -> next-day lunch with rice)
- Bacon & creme fraiche fresh pasta, Gochujang pork stir-fry noodles, Panang curry, Chicken red curry kit, Prawn pad thai, Tuna pasta bake
`;

export function validateMealPlanGuardrails(plan: WeeklyMealPlan): void {
  const serialized = JSON.stringify(plan);
  if (/mushy\s*peas/i.test(serialized)) {
    throw new Error("Guardrail blocked mushy peas — click Generate again.");
  }
  const thursday = plan.days.find((d) => /^thu/i.test(d.day.trim()));
  if (thursday && /ella'?s\s+lunch/i.test(thursday.lunch || "")) {
    throw new Error(
      "Guardrail blocked Ella's Lunch on Thursday — click Generate again."
    );
  }
}

export async function generateVaultMealPlan(params: {
  lockedDays?: Record<string, PlannedDay>;
  swapRequest?: { day: string; slot: "lunch" | "dinner"; note?: string };
  existingPlan?: WeeklyMealPlan | null;
}): Promise<{ plan: WeeklyMealPlan; usedVaultHistory: boolean }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const mealHub = await readVaultFile("wiki/Meal Planning.md");
  const historyText = mealHub?.content
    ? mealHub.content.slice(0, 12000)
    : FALLBACK_HISTORY;

  if (!apiKey) {
    return {
      plan: buildDemoMealPlan(),
      usedVaultHistory: Boolean(mealHub),
    };
  }

  const weekStart = getTodayDateStr();
  const systemPrompt = `You are Max's personal UK meal planner (Brighton & Hove, UK; 2-person household; primary supermarket: Lidl UK).
Design a practical, low-waste 7-day meal plan (Monday to Sunday) using Max's historical Obsidian meal vault below.

HARD RULES:
1. Mix ~70% proven favourites from the vault history with ~30% fresh new dinner ideas.
2. "Cook once, eat twice" batch-cooking: at least 3 dinners must produce leftovers that explicitly fill the next day's (or Friday WFH) lunch.
3. Cross-use shared base veg (white onions, peppers, salad veg, mangetout, spring onions) across multiple dishes to minimise waste.
4. STRICT EXCLUSION: NEVER include mushy peas anywhere in meals or shopping lists.
5. Never schedule "Ella's Lunch" on Thursday.
6. Respect every entry in lockedDays verbatim. If swapRequest is provided, replace ONLY that day/slot with a different fitting dish and update the shopping list accordingly.
7. Group lidlShoppingList in exact Lidl UK aisle walking order:
   1. Fruit & Veg (Produce)
   2. Bakery
   3. Meat, Fish & Meat-Free
   4. Dairy & Chilled
   5. Tins, Rice, Pasta & Cupboard
   6. Frozen
   7. Snacks / Sainsbury's Top-Up

Return ONLY valid JSON matching:
{
  "weekLabel": "Week of ${weekStart}",
  "days": [
    { "day": "Monday", "lunch": "...", "dinner": "...", "batchNote": "e.g. Batch x4 -> Tue lunch", "source": "vault" | "new" }
  ],
  "lidlShoppingList": [
    { "aisle": "1. Fruit & Veg (Produce)", "items": ["White onions (1 net — chilli, fajitas)"] }
  ],
  "wasteSavingsNote": "1-sentence summary of shared ingredients & leftovers."
}

--- MAX'S OBSIDIAN MEAL HISTORY ---
${historyText}`;

  const userPayload = JSON.stringify({
    weekStart,
    lockedDays: params.lockedDays || {},
    swapRequest: params.swapRequest || null,
    existingPlan: params.existingPlan || null,
  });

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: `${systemPrompt}\n\nRequest:\n${userPayload}` }],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.45,
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Empty response from Gemini");
  }

  const parsed = JSON.parse(rawText) as WeeklyMealPlan;
  if (!Array.isArray(parsed.days) || parsed.days.length === 0) {
    throw new Error("Invalid meal plan JSON structure");
  }
  validateMealPlanGuardrails(parsed);

  return { plan: parsed, usedVaultHistory: Boolean(mealHub) };
}

export async function saveMealPlanToObsidian(
  plan: WeeklyMealPlan
): Promise<{ ok: boolean; path: string; error?: string }> {
  const dateStr = getTodayDateStr();
  const path = `raw-sources/Meal plans/${dateStr} - Weekly Meal Plan.md`;

  const scheduleRows = plan.days.map(
    (d) =>
      `| **${d.day}** | ${d.lunch} | ${d.dinner} | ${d.batchNote || "-"} |`
  );

  const aisleBlocks = plan.lidlShoppingList.flatMap((a) => [
    `### ${a.aisle}`,
    ...a.items.map((it) => `- [ ] ${it}`),
    "",
  ]);

  const md = [
    "---",
    `title: "Weekly Meal Plan - ${plan.weekLabel.replace(/"/g, '\\"')}"`,
    `week_start: "${dateStr}"`,
    "household_size: 2",
    'strategy: "cook-once-eat-twice"',
    'supermarket: "Lidl UK"',
    "status: active",
    "tags:",
    "  - personal",
    "  - meal-planning",
    "  - groceries",
    "  - lidl-uk",
    "---",
    "",
    `# Weekly Meal Plan — ${plan.weekLabel}`,
    "",
    `> ${plan.wasteSavingsNote}`,
    "",
    "## Weekly Schedule (2-Person Batch Plan)",
    "",
    "| Day | Lunch | Dinner | Batch / Leftover Link |",
    "| :--- | :--- | :--- | :--- |",
    ...scheduleRows,
    "",
    "## Lidl UK Shopping List (Aisle Order)",
    "",
    ...aisleBlocks,
  ].join("\n");

  return writeVaultFile(
    path,
    md,
    `C.O.R.D. Meal Planner: save ${plan.weekLabel}`
  );
}

function buildDemoMealPlan(): WeeklyMealPlan {
  const weekStart = getTodayDateStr();
  return {
    weekLabel: `Week of ${weekStart}`,
    wasteSavingsNote:
      "White onions, peppers, and salad veg are shared across Chilli, Fajitas, Spetsifai, and Curry with 3 batch dinners feeding lunches.",
    days: [
      {
        day: "Monday",
        lunch: "Quiche & salad",
        dinner: "Chilli & jacket potatoes (batch x4)",
        batchNote: "Leftovers -> Tue lunch",
        source: "vault",
      },
      {
        day: "Tuesday",
        lunch: "Leftover chilli & microwave rice",
        dinner: "Chicken fajitas (batch x4)",
        batchNote: "Leftovers -> Wed lunch",
        source: "vault",
      },
      {
        day: "Wednesday",
        lunch: "Leftover fajita rice bowl",
        dinner: "Spetsifai & chips (batch x4)",
        batchNote: "Leftovers -> Fri WFH lunch",
        source: "vault",
      },
      {
        day: "Thursday",
        lunch: "Thai chicken noodle soup",
        dinner: "Smoky harissa halloumi & roasted pepper traybake",
        batchNote: "Uses remaining peppers & onions",
        source: "new",
      },
      {
        day: "Friday",
        lunch: "Leftover spetsifai & chips (WFH)",
        dinner: "Gochujang pork stir-fry noodles",
        batchNote: "Quick Friday cook",
        source: "vault",
      },
      {
        day: "Saturday",
        lunch: "Bacon, avocado & sweet chilli bagel",
        dinner: "Chicken red curry kit & rice",
        batchNote: "Uses remaining chicken thighs",
        source: "vault",
      },
      {
        day: "Sunday",
        lunch: "Sausage rolls & salad",
        dinner: "Lemon herb salmon, tenderstem & baby potatoes",
        batchNote: "Fresh light finish",
        source: "new",
      },
    ],
    lidlShoppingList: [
      {
        aisle: "1. Fruit & Veg (Produce)",
        items: [
          "White onions (1 net)",
          "Mixed peppers (2 packs)",
          "Lettuce, cucumber, cherry tomatoes, spring onions",
          "Baking potatoes (x2) & baby potatoes",
          "Mangetout, tenderstem broccoli & stir-fry veg pack",
          "Avocados (x2)",
        ],
      },
      {
        aisle: "2. Bakery",
        items: ["Bagels (1 pack)", "White tortilla wraps (1 pack)"],
      },
      {
        aisle: "3. Meat, Fish & Meat-Free",
        items: [
          "Chicken thighs (large pack — fajitas & curry)",
          "Pork mince (500g)",
          "Quorn mince (chilli)",
          "Spanish-style sausage / chorizo",
          "Bacon (1 pack) & salmon fillets (x2)",
        ],
      },
      {
        aisle: "4. Dairy & Chilled",
        items: ["Quiche (x1)", "Thai noodle soup (x1)", "Halloumi (x1)", "Sausage rolls (1 pack)"],
      },
      {
        aisle: "5. Tins, Rice, Pasta & Cupboard",
        items: ["Chopped tomatoes (x2 tins)", "Microwave rice (x3)", "Egg noodles", "Chilli & fajita seasoning"],
      },
      {
        aisle: "6. Frozen",
        items: ["Skinny oven chips"],
      },
      {
        aisle: "7. Snacks / Sainsbury's Top-Up",
        items: ["Good mixed nuts (Sainsbury's)", "Popcorn multipack (Sainsbury's)"],
      },
    ],
  };
}
