import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SANDBOX_ROOT_DIR = "opendesk-sandboxes";
const SAFE_SEGMENT_REGEX = /^[A-Za-z0-9._-]+$/;

export function getSandboxRootDir(): string {
  return path.resolve(os.tmpdir(), SANDBOX_ROOT_DIR);
}

function getSandboxBaseDir(): string {
  return getSandboxRootDir();
}

function sanitizeRepoSlug(repoFullName: string): string {
  const trimmed = repoFullName.trim();
  if (!trimmed) {
    throw new Error("Repository name cannot be empty when resolving sandbox path.");
  }

  if (trimmed.includes("\0") || trimmed.includes("\\") || trimmed.includes("..")) {
    throw new Error(
      `Invalid repository identifier "${repoFullName}": path traversal sequences are not allowed.`,
    );
  }

  const segments = trimmed.split("/").filter(Boolean);
  if (segments.length !== 2) {
    throw new Error(
      `Invalid repository identifier "${repoFullName}": expected "owner/repo".`,
    );
  }

  const [owner, repo] = segments;
  if (
    owner === "." ||
    owner === ".." ||
    repo === "." ||
    repo === ".." ||
    !SAFE_SEGMENT_REGEX.test(owner) ||
    !SAFE_SEGMENT_REGEX.test(repo)
  ) {
    throw new Error(
      `Invalid repository identifier "${repoFullName}": contains unsupported path characters.`,
    );
  }

  const sanitizedSlug = `${owner}__${repo}`
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!sanitizedSlug || sanitizedSlug === "." || sanitizedSlug === "..") {
    throw new Error(
      `Could not derive a safe sandbox directory name from "${repoFullName}".`,
    );
  }

  return sanitizedSlug;
}

export function resolveSandboxPath(repoFullName: string): string {
  const baseDir = getSandboxBaseDir();
  const sanitizedSlug = sanitizeRepoSlug(repoFullName);
  const targetPath = path.resolve(baseDir, sanitizedSlug);

  const relative = path.relative(baseDir, targetPath);
  if (
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    throw new Error(
      `Resolved sandbox path escapes sandbox root for "${repoFullName}".`,
    );
  }

  return targetPath;
}

export function getSandboxStatus(repoFullName: string): {
  path: string;
  exists: boolean;
} {
  const sandboxPath = resolveSandboxPath(repoFullName);
  return {
    path: sandboxPath,
    exists: fs.existsSync(sandboxPath),
  };
}
