import { fetchRoleEvidence, RepositoryLookupError } from "@/github/service/github-service";
import { discoverRoles } from "./role-discovery";
import {
  deleteDesk,
  findCuratedRepoByFullName,
  readCuratedRepos,
  readDesks,
  upsertDesk,
} from "@/desk/repo/desk-store";
import type {
  CuratedRepo,
  Desk,
  EnrollDeskInput,
} from "@/desk/types";

export interface ParsedGitHubRepo {
  owner: string;
  name: string;
  fullName: string;
  url: string;
}

const OWNER_SEGMENT_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_SEGMENT_REGEX = /^[A-Za-z0-9_.-]{1,100}$/;

export function parseGitHubRepoInput(raw: string): ParsedGitHubRepo {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Enter a GitHub repository URL or owner/repo.");
  }

  let cleaned = trimmed;

  if (/^https?:\/\//i.test(cleaned)) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(cleaned);
    } catch {
      throw new Error(
        "Invalid GitHub URL. Use https://github.com/owner/repo or owner/repo.",
      );
    }

    const hostname = parsedUrl.hostname.toLowerCase();
    if (hostname !== "github.com" && hostname !== "www.github.com") {
      throw new Error(
        "Only GitHub repositories are supported. Use https://github.com/owner/repo.",
      );
    }
    cleaned = parsedUrl.pathname;
  } else {
    cleaned = cleaned.replace(/^(?:www\.)?github\.com\//i, "");
  }

  cleaned = cleaned.replace(/^\/+|\/+$/g, "");
  const segments = cleaned.split("/").filter(Boolean);

  if (segments.length < 2) {
    throw new Error(
      "Could not parse owner and repository name. Use owner/repo or https://github.com/owner/repo.",
    );
  }

  const owner = segments[0];
  const name = segments[1].replace(/\.git$/i, "");

  if (!OWNER_SEGMENT_REGEX.test(owner) || !REPO_SEGMENT_REGEX.test(name) || name === "." || name === "..") {
    throw new Error(
      `Invalid GitHub repository "${owner}/${name}". Check the owner and repo name and try again.`,
    );
  }

  const fullName = `${owner}/${name}`;
  return {
    owner,
    name,
    fullName,
    url: `https://github.com/${fullName}`,
  };
}

export function getCuratedRepos(): CuratedRepo[] {
  return readCuratedRepos();
}

export function listDesks(): Desk[] {
  return readDesks();
}

export function enrollDesk(input: EnrollDeskInput): Desk {
  return upsertDesk(input);
}

export function removeDesk(id: string): boolean {
  return deleteDesk(id);
}

export async function scanRepository(repoInput: string): Promise<CuratedRepo> {
  const parsed = parseGitHubRepoInput(repoInput);
  let evidence: Awaited<ReturnType<typeof fetchRoleEvidence>>;
  try {
    evidence = await fetchRoleEvidence(parsed.owner, parsed.name);
  } catch (error) {
    if (error instanceof RepositoryLookupError && error.status === 503) {
      const curated = findCuratedRepoByFullName(parsed.fullName);
      if (curated) return { ...curated, scanSource: "curated" };
    }
    throw error;
  }
  const [owner, name] = evidence.fullName.split("/");
  const roles = discoverRoles(name, evidence.paths, evidence.issues, evidence.issuesAvailable);
  const guide = evidence.paths.find(path => /(^|\/)contributing(?:\.md)?$/i.test(path));
  const issueNote = evidence.issuesAvailable
    ? ` Reviewed ${evidence.issues.length} recent open issues.`
    : " Issue data was unavailable.";
  return {
    id: `repo-${evidence.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    owner, name,
    fullName: evidence.fullName,
    url: `https://github.com/${evidence.fullName}`,
    description: evidence.description,
    language: evidence.language,
    stars: evidence.stars,
    scanSource: "github",
    orientationSummary: roles.length
      ? `Suggested contributor roles based on the files in ${evidence.fullName}.${issueNote}`
      : `No contributor territories found in the visible repository files.${issueNote}`,
    houseRules: guide ? [`Read the contribution guide in ${guide} before opening a pull request.`] : [],
    roles,
  };
}
