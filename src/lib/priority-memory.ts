import {
  isVaultConfigured,
  readVaultFile,
  writeVaultFile,
} from "./github-vault";

const MEMORY_PATH = "daily/priority-memory.json";
const MAX_ENTRIES = 25;

export interface PriorityMove {
  at: string;
  direction: "PROMOTED" | "DEMOTED" | "REORDERED";
  title: string;
  fromRank: number;
  toRank: number;
}

export async function readPriorityMemory(): Promise<PriorityMove[]> {
  if (!isVaultConfigured()) return [];
  const file = await readVaultFile(MEMORY_PATH);
  if (!file?.content) return [];
  try {
    const parsed = JSON.parse(file.content);
    return Array.isArray(parsed) ? (parsed as PriorityMove[]) : [];
  } catch {
    return [];
  }
}

export async function recordPriorityMove(move: {
  title: string;
  fromRank: number;
  toRank: number;
}): Promise<{ ok: boolean; count: number }> {
  if (!isVaultConfigured()) return { ok: false, count: 0 };
  const direction: PriorityMove["direction"] =
    move.toRank < move.fromRank
      ? "PROMOTED"
      : move.toRank > move.fromRank
        ? "DEMOTED"
        : "REORDERED";

  const existing = await readPriorityMemory();
  const next: PriorityMove[] = [
    ...existing,
    {
      at: new Date().toISOString().slice(0, 16),
      direction,
      title: move.title.trim().slice(0, 120),
      fromRank: move.fromRank,
      toRank: move.toRank,
    },
  ].slice(-MAX_ENTRIES);

  const res = await writeVaultFile(
    MEMORY_PATH,
    JSON.stringify(next, null, 2) + "\n",
    `C.O.R.D. priority memory: ${direction} "${move.title.slice(0, 40)}"`
  );
  return { ok: res.ok, count: next.length };
}

export async function getPriorityMemoryPrompt(): Promise<string> {
  const moves = await readPriorityMemory();
  if (moves.length === 0) return "";

  const lines = moves.map(
    (m) =>
      `- ${m.direction} (#${m.fromRank} -> #${m.toRank}): "${m.title}"`
  );

  return (
    "\nLEARNED USER PRIORITY PREFERENCES (from Max's recent drag-and-drop task reorders):\n" +
    lines.join("\n") +
    "\nApply these learned preferences when estimating `estimatedMinutes` for new TASK items: " +
    "for tasks similar to PROMOTED items, bias `estimatedMinutes` lower (2 to 5 mins) so they rise into the Top 5; " +
    "for tasks similar to DEMOTED items, bias `estimatedMinutes` higher (25 to 45 mins) so they sit lower in the backlog.\n"
  );
}
