import {
  countToLevel,
  readUserProfile,
  writeUserProfile,
} from "@/profile/repo/profile-store";
import type { UserProfile } from "@/profile/types";

export interface RecordVerifiedPrActivityInput {
  roleTitle: string;
  issueNumber: number;
  issueTitle: string;
  checksSummary?: string;
}

export function getProfile(): UserProfile {
  return readUserProfile();
}

export function recordVerifiedPrActivity(
  input: RecordVerifiedPrActivityInput,
): UserProfile {
  const profile = readUserProfile();
  const heatmap = profile.heatmap.map((day) => ({ ...day }));

  if (heatmap.length > 0) {
    const lastIndex = heatmap.length - 1;
    const latest = heatmap[lastIndex];
    const nextCount = latest.count + 1;
    const nextLevel = Math.min(
      4,
      Math.max(countToLevel(nextCount), latest.level + 1),
    ) as 0 | 1 | 2 | 3 | 4;

    heatmap[lastIndex] = {
      ...latest,
      count: nextCount,
      level: nextLevel,
      roleTitle: input.roleTitle,
      prSummary: `PR #${input.issueNumber}: ${input.issueTitle}`,
      checksSummary:
        input.checksSummary?.trim() || "All deterministic verification gates passed",
    };
  }

  let streakDays = 0;
  for (let i = heatmap.length - 1; i >= 0; i -= 1) {
    if (heatmap[i].count > 0) {
      streakDays += 1;
    } else {
      break;
    }
  }

  const updated: UserProfile = {
    ...profile,
    verifiedPrCount: profile.verifiedPrCount + 1,
    streakDays,
    heatmap,
  };

  return writeUserProfile(updated);
}
