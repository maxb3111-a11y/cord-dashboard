import { test, expect, type Page } from "@playwright/test";

const MOCK_DASHBOARD = {
  syncedAt: new Date().toISOString(),
  mode: "live",
  vaultConnected: true,
  cordConnected: true,
  tasks: [
    { id: "t1", title: "Check snow equipment", estimatedMinutes: 20, priority: 1, source: "google" },
    { id: "t2", title: "Confirm Moneybox account details", estimatedMinutes: 5, priority: 2, source: "google" },
    { id: "t3", title: "Renew postal vote", estimatedMinutes: 5, priority: 3, source: "google" },
    { id: "t4", title: "Review London Gatwick AutoPay notice", estimatedMinutes: 5, priority: 4, source: "google" },
    { id: "t5", title: "Review Tour Guide Visa guidance", estimatedMinutes: 5, priority: 5, source: "google" },
    { id: "t6", title: "Backlog task #6", estimatedMinutes: 15, priority: 6, source: "google" },
  ],
  waitingTasks: [
    { id: "w1", title: "@waiting Reply from Brighton Marina", estimatedMinutes: 5, priority: 1, waiting: true, source: "google" },
  ],
  events: [
    { id: "e1", title: "Weekly /health-check review", start: "19:00", end: "19:30", location: "Home Repo" },
  ],
  gmail: [
    { id: "g1", subject: "Re: Ski Equipment Checklist", from: "Draft", snippet: "Confirming boots and helmet are packed...", date: "Draft", kind: "draft" },
  ],
  meals: {
    today: { dayLabel: "Today", breakfast: "Overnight oats", lunch: "Chicken wraps", dinner: "Cottage pie" },
    tomorrow: { dayLabel: "Tomorrow", breakfast: "Eggs on sourdough", lunch: "Not planned", dinner: "Salmon & greens" },
  },
  weather: {
    location: "Brighton & Hove",
    tempC: 8,
    windKts: 9,
    seaTempC: 11.8,
    waveHeightM: 1.1,
    tideState: "Falling",
    points: [
      { time: "04:00", height: 0.9, type: "low" },
      { time: "10:00", height: 6.2, type: "high" },
      { time: "16:00", height: 0.6, type: "low" },
      { time: "22:00", height: 6.0, type: "high" },
    ],
  },
  vault: {
    dailyPath: "daily/2026-12-01.md",
    dailyNote: { path: "daily/2026-12-01.md", title: "2026-12-01", content: "# 2026-12-01\n\n## Meals\n- **Dinner:** Cottage pie" },
    wikiIndex: { path: "wiki/index.md", title: "Wiki Index", content: "# Wiki Index\n- [[Home Repo Pattern]]\n- [[Meal Planning]]" },
    homeNote: { path: "Home.md", title: "Home", content: "# Home Dashboard" },
  },
};

async function setupSafeApiMocks(page: Page, isLargeText: boolean) {
  await page.route("**/api/auth", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ authenticated: true, authRequired: false }) })
  );
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(MOCK_DASHBOARD) })
  );
  await page.route("**/api/tasks", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, timeLabel: "16:45", learned: true, memoryCount: 1 }) })
  );
  await page.route("**/api/meals", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, obsidianPath: "daily/2026-12-01.md" }) })
  );
  await page.route("**/api/capture", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        results: [{ actionType: "IDEA_NOTE", title: "Mobile test note", destinations: ["Obsidian"], status: "ok", message: "Routed to Obsidian" }],
      }),
    })
  );

  if (isLargeText) {
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.style.fontSize = "135%";
      });
    });
  }
}

test.describe("Mobile Persona E2E & UX Audit", () => {
  test("Full interactive mobile flow, layout overflow, spellcheck, celebration & scheduling", async ({ page }, testInfo) => {
    const isLargeText = testInfo.project.name.includes("LargeText");
    await setupSafeApiMocks(page, isLargeText);

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByText("Today at a glance")).toBeVisible();

    // 1. Check zero horizontal overflow on Overview
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth, `Horizontal overflow on ${testInfo.project.name}`).toBeLessThanOrEqual(overflow.clientWidth + 2);

    // 2. Verify live UK spellcheck on Universal Quick Capture
    const captureBox = page.locator("textarea").first();
    await expect(captureBox).toHaveAttribute("spellcheck", "true");
    await expect(captureBox).toHaveAttribute("lang", "en-GB");
    await captureBox.fill("Note: mobile persona test");
    await page.getByRole("button", { name: /Organise & Route/i }).click();
    await expect(page.getByText("Routed to Obsidian")).toBeVisible();

    // 3. Verify Top 5 collapse + View more button
    await expect(page.getByRole("button", { name: /View 1 more tasks/i })).toBeVisible();

    // 4. Verify instant optimistic one-click "Today" schedule button
    const firstScheduleBtn = page.getByRole("button", { name: /Add Check snow equipment to today's schedule/i });
    await firstScheduleBtn.click();
    await expect(page.getByText(/Scheduled "Check snow equipment"/i).or(page.getByText(/Added "Check snow equipment"/i))).toBeVisible();

    // 5. Verify sense of achievement when ticking off a task
    const completeBtn = page.getByRole("button", { name: /Complete Confirm Moneybox account details/i });
    await completeBtn.click();
    await expect(page.getByText(/Nice! Cleared "Confirm Moneybox account details"/i)).toBeVisible();
    await expect(page.getByText("1 done today", { exact: true })).toBeVisible();

    // 6. Verify inline Home screen meal editing
    const dinnerInput = page.getByLabel("Today dinner");
    await dinnerInput.fill("Chilli & jacket potato");
    await dinnerInput.press("Enter");
    await expect(page.getByText(/Saved to C\.O\.R\.D\. & Obsidian/i)).toBeVisible();

    // 7. Open mobile drawer & verify Meal Planner Manual Blank Week + System Guide
    const menuBtn = page.getByRole("button", { name: "Open menu" });
    if (await menuBtn.isVisible()) {
      await menuBtn.click();
    }
    await page.getByRole("button", { name: "Meal Planner" }).click();
    await expect(page.getByText("Vault-Backed Smart Meal Planner")).toBeVisible();
    await page.getByRole("button", { name: "Manual Blank Week" }).click();
    await expect(page.getByPlaceholder("Add dinner...").first()).toBeVisible();

    if (await menuBtn.isVisible()) {
      await menuBtn.click();
    }
    await page.getByRole("button", { name: "System Guide" }).click();
    await expect(page.getByText("Links & Local Paths")).toBeVisible();

    // Capture full-page screenshot per device persona
    await page.screenshot({
      path: `test-results/mobile-screenshots/${testInfo.project.name}.png`,
      fullPage: true,
    });

    expect(consoleErrors, `Console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join(" | ")}`).toEqual([]);
  });
});
