import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { fetchCordData } from "@/lib/cord-api";
import {
  getTodayDateStr,
  isVaultConfigured,
  readVaultFile,
} from "@/lib/github-vault";
import type { DashboardData, VaultNotePreview } from "@/lib/types";

// Lightweight 60s server-side cache for slow-changing vault index/home files
const STATIC_VAULT_TTL_MS = 60_000;
let cachedStaticVault: {
  at: number;
  wikiIndex: VaultNotePreview | null;
  homeNote: VaultNotePreview | null;
} | null = null;

async function readStaticVaultFiles() {
  const now = Date.now();
  if (cachedStaticVault && now - cachedStaticVault.at < STATIC_VAULT_TTL_MS) {
    return {
      wikiIndex: cachedStaticVault.wikiIndex,
      homeNote: cachedStaticVault.homeNote,
    };
  }
  const [wikiIndex, homeNote] = await Promise.all([
    readVaultFile("wiki/index.md"),
    readVaultFile("Home.md"),
  ]);
  cachedStaticVault = { at: now, wikiIndex, homeNote };
  return { wikiIndex, homeNote };
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dailyPath = `daily/${getTodayDateStr()}.md`;
  const [cordRes, dailyNote, staticVault] = await Promise.all([
    fetchCordData(),
    readVaultFile(dailyPath),
    readStaticVaultFiles(),
  ]);
  const { wikiIndex, homeNote } = staticVault;

  const vaultConnected = isVaultConfigured();

  const payload: DashboardData = {
    syncedAt: new Date().toISOString(),
    mode: cordRes.live || vaultConnected ? "live" : "demo",
    vaultConnected,
    cordConnected: cordRes.live,
    tasks: cordRes.data.tasks,
    waitingTasks: cordRes.data.waitingTasks,
    events: cordRes.data.events,
    gmail: cordRes.data.gmail,
    meals: cordRes.data.meals,
    weather: cordRes.data.weather,
    vault: {
      dailyPath,
      dailyNote:
        dailyNote ||
        (!vaultConnected
          ? {
              path: dailyPath,
              title: getTodayDateStr(),
              content:
                "# Daily Log Preview\n\nConnect `GITHUB_TOKEN` in `.env.local` to stream your live Obsidian `daily/`, `Home.md`, and `wiki/index.md` notes two-way.",
            }
          : null),
      wikiIndex:
        wikiIndex ||
        (!vaultConnected
          ? {
              path: "wiki/index.md",
              title: "Wiki Index",
              content:
                "## AI Knowledge Architectures\n- [[LLM Wiki]]\n- [[Home Repo Pattern]]\n- [[Obsidian Life OS]]\n- [[Dashboard pro]]\n- [[UI Inspiration]]",
            }
          : null),
      homeNote,
    },
  };

  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "private, max-age=10, stale-while-revalidate=60",
    },
  });
}
