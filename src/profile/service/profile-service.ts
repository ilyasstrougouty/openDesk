import { readUserProfile } from "@/profile/repo/profile-store";
import type { UserProfile } from "@/profile/types";

export function getProfile(): UserProfile {
  return readUserProfile();
}
