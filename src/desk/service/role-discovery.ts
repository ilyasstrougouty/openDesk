import type { DiscoveredRole, RoleAccent } from "@/desk/types";
import type { RepositoryRoleIssue } from "@/github/service/github-service";

interface Territory {
  title: string;
  terms: string[];
  accent: RoleAccent;
  priority: number;
}

const specializations: Array<Territory & { names: RegExp }> = [
  { names: /^(docs?|documentation|guides?|readme\.md)$/i, title: "Documentation", terms: ["docs", "documentation", "guide"], accent: "emerald", priority: 3 },
  { names: /^(tests?|__tests__|e2e|specs?|integration-tests)$/i, title: "Test Engineering", terms: ["tests", "testing", "flaky", "regression"], accent: "emerald", priority: 3 },
  { names: /^(cli|cmd|commands|bin)$/i, title: "CLI Engineering", terms: ["cli", "command", "terminal"], accent: "amber", priority: 4 },
  { names: /^(models?|training|inference|datasets?|notebooks?)$/i, title: "Machine Learning", terms: ["model", "training", "inference", "dataset"], accent: "teal", priority: 4 },
  { names: /^(frontend|components|ui|web|client)$/i, title: "Frontend Engineering", terms: ["frontend", "ui", "component", "browser"], accent: "sky", priority: 4 },
  { names: /^(backend|api|server|routes)$/i, title: "Backend Engineering", terms: ["backend", "server", "api", "route"], accent: "teal", priority: 4 },
  { names: /^(parser|lexer|compile|compiler|syntax|codegen)$/i, title: "Compiler Engineering", terms: ["compile", "compiler", "parser", "lexer", "syntax", "codegen"], accent: "amber", priority: 4 },
  { names: /^(workflows|ci)$/i, title: "Build & CI", terms: ["ci", "workflow", "build"], accent: "amber", priority: 3 },
  { names: /^(examples?|demos?)$/i, title: "Examples", terms: ["example", "demo"], accent: "sky", priority: 2 },
];

function displayName(name: string): string {
  return name.replace(/[-_.]+/g, " ").replace(/\b\w/g, first => first.toUpperCase());
}

const containers = new Set(["apps", "packages", "crates", "src", "lib"]);
const ignored = /^(?:\.|node_modules$|vendor$|dist$|build$|out$|coverage$|target$|__pycache__$)/i;

function words(text: string): string[] {
  return text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

const genericWords = new Set([
  ...containers, "contributor", "engineering", "engineer", "library", "package",
  "index", "main", "file", "js", "ts", "py", "go", "rs", "tsx", "jsx", "md",
]);

export function scoreRoleIssue(
  roleTitle: string,
  territoryPaths: string[],
  issue: { title: string; labels: string[]; summary?: string },
): number {
  const area = specializations.find(item => item.title === roleTitle);
  const terms = new Set([...words(roleTitle), ...(area?.terms ?? [])]);
  for (const path of territoryPaths) {
    const leaf = path.replace(/\/$/, "").split("/").at(-1) ?? "";
    words(leaf).forEach(word => terms.add(word));
  }
  const primary = new Set(words([issue.title, ...issue.labels].join(" ")));
  const secondary = new Set(words(issue.summary ?? ""));
  let score = 0;
  for (const term of terms) {
    if (term.length < 2 || genericWords.has(term)) continue;
    if (primary.has(term)) score += 3;
    else if (secondary.has(term)) score += 1;
  }
  return score;
}

export function discoverRoles(
  repoName: string, paths: string[], issues: RepositoryRoleIssue[], issuesAvailable: boolean,
): DiscoveredRole[] {
  const groups = new Map<string, { territory: Territory; paths: string[] }>();
  const directories = paths.filter(path => path.endsWith("/"));
  const primaryFiles = paths.filter(path =>
    (!path.includes("/") || /^(?:src|lib)\/[^/]+$/.test(path)) &&
    /\.(?:py|js|jsx|ts|tsx|rs|go|cs|c|cpp|php|rb|java|kt|swift|lua|sh|l|y)$/i.test(path) &&
    !/(?:^|\.)(?:config|setup|lock)\./i.test(path)
  );
  const candidates = [...directories, ...primaryFiles, ...paths.filter(path => /^readme\.md$/i.test(path))];

  for (const path of candidates) {
    const parts = path.replace(/\/$/, "").split("/");
    const base = parts.at(-1)!;
    if (ignored.test(base)) continue;
    if (parts[0] === ".github" && base !== "workflows") continue;
    if (parts.length === 1 && containers.has(base) && directories.some(child =>
      child !== path && child.startsWith(path) && !ignored.test(child.slice(path.length))
    )) continue;
    if (/^readme\.md$/i.test(base) && directories.some(dir => /^(?:docs?|guides?)\/$/i.test(dir))) continue;
    const isSourceFile = primaryFiles.includes(path);
    const areaName = isSourceFile ? base.split(/[._-]/)[0] : base;
    const area = specializations.find(group => group.names.test(areaName));
    const isMain = containers.has(base) || isSourceFile;
    const component = isMain ? repoName : base;
    const territory: Territory = area || {
      title: `${displayName(component)} Contributor`,
      terms: [component, ...component.split(/[-_.]/).filter(term => term.length >= 3)],
      priority: isMain || (parts.length > 1 && containers.has(parts[0])) ? 3 : 0,
      accent: "teal",
    };
    const group = groups.get(territory.title) ?? { territory, paths: [] };
    group.paths.push(path);
    groups.set(territory.title, group);
  }

  return [...groups.values()].map(({ territory, paths: territoryPaths }) => {
    const slug = encodeURIComponent(territory.title.toLowerCase().replace(/\s+/g, "-"));
    // Show the entry point before ancillary files in single-package repositories.
    const sortedPaths = [...territoryPaths].sort((a, b) => {
      const rank = (path: string) => {
        if (/^(?:src\/|lib\/)?(?:index|main)\.(?!d\.)/i.test(path)) return 0;
        if (path.endsWith("/")) return 1;
        return 2;
      };
      return rank(a) - rank(b) || a.localeCompare(b);
    });
    const visiblePaths = sortedPaths.slice(0, 4);
    const matches = issues.map(issue => ({
      issue, score: scoreRoleIssue(territory.title, visiblePaths, issue),
    })).filter(match => match.score > 0).sort((a, b) => b.score - a.score);
    const sample = matches[0]?.issue;
    const issueNote = sample ? ` Matched #${sample.number}: ${sample.title}.` : "";
    const role: DiscoveredRole = {
      id: `${repoName}-${slug}`, slug, title: territory.title, accent: territory.accent,
      territoryPaths: visiblePaths,
      summary: `Work in ${sortedPaths.slice(0, 2).join(" and ")}.${issueNote}`,
      issueCount: issuesAvailable ? matches.length : undefined,
    };
    return { role, score: territory.priority + Math.min(matches.length, 4) };
  }).sort((a, b) => b.score - a.score || a.role.title.localeCompare(b.role.title))
    .slice(0, 6).map(({ role }) => role);
}
