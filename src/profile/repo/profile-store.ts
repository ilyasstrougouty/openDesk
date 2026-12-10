import { readJsonFile, writeJsonFile } from "@/lib/json-store";
import { UserProfileSchema, type ActivityDay, type UserProfile } from "@/profile/types";

interface PrTemplate {
  roleTitle: "AI Engineer" | "Data Scientist" | "Frontend";
  prSummary: string;
  checksSummary: string;
}

const PR_TEMPLATES: readonly PrTemplate[] = [
  {
    roleTitle: "AI Engineer",
    prSummary: "PR #39: Stabilize sandbox timeout retries in Codex runner",
    checksSummary: "4/4 checks passed · vitest + tsc + arch-lint",
  },
  {
    roleTitle: "AI Engineer",
    prSummary: "PR #34: Enforce read-only scope on Scout agent worktree",
    checksSummary: "4/4 checks passed · vitest + eslint + arch-lint",
  },
  {
    roleTitle: "AI Engineer",
    prSummary: "PR #28: Add structured JSON output parser for eval harness",
    checksSummary: "5/5 checks passed · vitest + tsc + schema-check",
  },
  {
    roleTitle: "Data Scientist",
    prSummary: "PR #31820: Fix batch padding mask in Whisper feature extractor",
    checksSummary: "6/6 checks passed · pytest + ruff + doctest",
  },
  {
    roleTitle: "Data Scientist",
    prSummary: "PR #31794: Benchmark fp16 token throughput on Llama-3 attention",
    checksSummary: "5/5 checks passed · pytest + mypy + ruff",
  },
  {
    roleTitle: "Data Scientist",
    prSummary: "PR #31642: Guard NaN loss values in cosine warmup scheduler",
    checksSummary: "4/4 checks passed · pytest + ruff",
  },
  {
    roleTitle: "Frontend",
    prSummary: "PR #21: Reduce layout shift on Desk role selector cards",
    checksSummary: "3/3 checks passed · vitest + eslint + next build",
  },
  {
    roleTitle: "Frontend",
    prSummary: "PR #17: Keyboard navigation & focus ring on Mission drawer",
    checksSummary: "3/3 checks passed · vitest + tsc + a11y",
  },
  {
    roleTitle: "Frontend",
    prSummary: "PR #12: Memoize 16-week contribution heatmap cells",
    checksSummary: "4/4 checks passed · vitest + tsc + eslint",
  },
];

// Fixed UTC anchor date guarantees identical SSR and CSR output with zero hydration mismatch.
const ANCHOR_DATE_UTC = Date.UTC(2026, 3, 12); // 2026-04-12
const TOTAL_DAYS = 112; // 16 full weeks

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatUtcIsoDate(timestampMs: number): string {
  const date = new Date(timestampMs);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function countToLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

function buildDeterministicProfile(): UserProfile {
  const rand = createSeededRandom(20260412);
  const heatmap: ActivityDay[] = [];
  const msPerDay = 24 * 60 * 60 * 1000;

  let templateCursor = 0;

  for (let offset = TOTAL_DAYS - 1; offset >= 0; offset -= 1) {
    const timestamp = ANCHOR_DATE_UTC - offset * msPerDay;
    const date = new Date(timestamp);
    const dayOfWeek = date.getUTCDay(); // 0 Sun .. 6 Sat
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // Guarantee a realistic 7-day active streak leading up to the anchor date.
    const inRecentStreak = offset < 7;
    const roll = rand();

    let count = 0;
    if (inRecentStreak) {
      count = offset === 0 ? 4 : offset === 2 ? 3 : offset === 5 ? 2 : 1 + Math.floor(rand() * 3);
    } else if (isWeekend) {
      if (roll > 0.68) count = 1;
      if (roll > 0.9) count = 2;
    } else {
      if (roll > 0.34) count = 1;
      if (roll > 0.6) count = 2;
      if (roll > 0.8) count = 3;
      if (roll > 0.92) count = 5;
    }

    const level = countToLevel(count);

    if (count > 0) {
      const template = PR_TEMPLATES[templateCursor % PR_TEMPLATES.length];
      templateCursor += 1;
      heatmap.push({
        date: formatUtcIsoDate(timestamp),
        count,
        level,
        roleTitle: template.roleTitle,
        prSummary: template.prSummary,
        checksSummary: template.checksSummary,
      });
    } else {
      heatmap.push({
        date: formatUtcIsoDate(timestamp),
        count: 0,
        level: 0,
      });
    }
  }

  let streakDays = 0;
  for (let i = heatmap.length - 1; i >= 0; i -= 1) {
    if (heatmap[i].count > 0) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return {
    handle: "@ilyasstrougouty",
    displayName: "Ilyass Trougouty",
    tagline: "Verified open-source contributor · AI Systems & Eval Harnesses",
    verifiedPrCount: 14,
    streakDays,
    heatmap,
  };
}

const PROFILE_FILE = "profile.json";
const CACHED_PROFILE: UserProfile = buildDeterministicProfile();

function cloneProfile(profile: UserProfile): UserProfile {
  return {
    ...profile,
    heatmap: profile.heatmap.map((day) => ({ ...day })),
  };
}

export function readUserProfile(): UserProfile {
  const stored = readJsonFile<unknown>(PROFILE_FILE, null);
  if (stored !== null) {
    const parsed = UserProfileSchema.safeParse(stored);
    if (parsed.success && parsed.data.heatmap.length === TOTAL_DAYS) {
      return cloneProfile(parsed.data);
    }
  }
  return cloneProfile(CACHED_PROFILE);
}

export function writeUserProfile(profile: UserProfile): UserProfile {
  const parsed = UserProfileSchema.parse(profile);
  writeJsonFile(PROFILE_FILE, parsed);
  return cloneProfile(parsed);
}
