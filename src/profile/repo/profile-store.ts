import { readJsonFile, writeJsonFile } from "@/lib/json-store";
import { UserProfileSchema, type ActivityDay, type UserProfile } from "@/profile/types";

const PROFILE_FILE = "profile.json";
const TOTAL_DAYS = 112;
const DAY_MS = 86_400_000;

function currentHeatmap(previous: ActivityDay[] = []): ActivityDay[] {
  const daysByDate = new Map(previous.map((day) => [day.date, day]));
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());

  return Array.from({ length: TOTAL_DAYS }, (_, index) => {
    const date = new Date(todayUtc - (TOTAL_DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10);
    return daysByDate.get(date) ?? { date, count: 0, level: 0 };
  });
}

export function countToLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

export function readUserProfile(): UserProfile {
  const parsed = UserProfileSchema.safeParse(readJsonFile<unknown>(PROFILE_FILE, null));
  if (parsed.success) {
    const heatmap = currentHeatmap(parsed.data.heatmap);
    let streakDays = 0;
    for (let i = heatmap.length - 1; i >= 0 && heatmap[i].count > 0; i -= 1) {
      streakDays += 1;
    }
    return { ...parsed.data, heatmap, streakDays };
  }
  return {
    displayName: "Your workspace",
    handle: "",
    tagline: "",
    verifiedPrCount: 0,
    streakDays: 0,
    heatmap: currentHeatmap(),
  };
}

export function writeUserProfile(profile: UserProfile): UserProfile {
  const parsed = UserProfileSchema.parse(profile);
  writeJsonFile(PROFILE_FILE, parsed);
  return parsed;
}
