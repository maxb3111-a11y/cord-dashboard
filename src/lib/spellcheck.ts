export interface SpellingSuggestion {
  word: string;
  suggestion: string;
  index: number;
}

const COMMON_TYPOS: Record<string, string> = {
  injest: "ingest",
  injestion: "ingestion",
  sever: "server",
  severs: "servers",
  tommorow: "tomorrow",
  tomorow: "tomorrow",
  recieve: "receive",
  calender: "calendar",
  schdule: "schedule",
  schedual: "schedule",
  paln: "plan",
  theb: "then",
  seperate: "separate",
  definately: "definitely",
  wich: "which",
  becuase: "because",
  thier: "their",
  untill: "until",
  wierd: "weird",
  grocerys: "groceries",
  grocieries: "groceries",
  spetsifai: "spetzofai",
  teh: "the",
  adn: "and",
  taht: "that",
  wiht: "with",
  emial: "email",
  meating: "meeting",
  remidner: "reminder",
  dashbaord: "dashboard",
  obsidan: "Obsidian",
};

function matchCase(original: string, replacement: string): string {
  if (!original) return replacement;
  if (original === original.toUpperCase()) return replacement.toUpperCase();
  if (original[0] === original[0].toUpperCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function findSpellingSuggestions(text: string): SpellingSuggestion[] {
  const suggestions: SpellingSuggestion[] = [];
  const seen = new Set<string>();
  const urlRanges: Array<[number, number]> = [];
  for (const m of text.matchAll(/https?:\/\/\S+/gi)) {
    if (typeof m.index === "number") {
      urlRanges.push([m.index, m.index + m[0].length]);
    }
  }

  for (const m of text.matchAll(/\b[A-Za-z]{3,}\b/g)) {
    const idx = m.index ?? -1;
    if (idx < 0) continue;
    if (urlRanges.some(([start, end]) => idx >= start && idx < end)) continue;

    const word = m[0];
    const lower = word.toLowerCase();
    const fix = COMMON_TYPOS[lower];
    if (fix && !seen.has(lower)) {
      seen.add(lower);
      suggestions.push({
        word,
        suggestion: matchCase(word, fix),
        index: idx,
      });
    }
  }
  return suggestions.slice(0, 4);
}

export function applySpellingFix(
  text: string,
  item: SpellingSuggestion
): string {
  const escaped = item.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(new RegExp(`\\b${escaped}\\b`, "g"), item.suggestion);
}
