import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

function collectMarkdown(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const files: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectMarkdown(full));
    } else if (entry.name.endsWith(".md")) {
      files.push(full);
    }
  }
  return files;
}

function checkLinks(files: string[]): string[] {
  const errors: string[] = [];
  const linkRegex = /\[[^\]]+\]\(([^)]+)\)/g;

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    let match: RegExpExecArray | null;
    while ((match = linkRegex.exec(content)) !== null) {
      const rawTarget = match[1].trim();
      if (
        rawTarget.startsWith("http://") ||
        rawTarget.startsWith("https://") ||
        rawTarget.startsWith("mailto:") ||
        rawTarget.startsWith("#")
      ) {
        continue;
      }

      const [targetPath] = rawTarget.split("#");
      if (!targetPath) continue;

      const resolved = path.resolve(path.dirname(file), targetPath);
      if (!fs.existsSync(resolved)) {
        errors.push(
          `Broken link in ${path.relative(ROOT, file)} -> "${rawTarget}" (resolved to ${path.relative(ROOT, resolved)})`,
        );
      }
    }
  }
  return errors;
}

function checkIndexCoverage(dirRel: string): string[] {
  const dir = path.join(ROOT, dirRel);
  const indexPath = path.join(dir, "index.md");
  if (!fs.existsSync(indexPath)) return [];

  const indexContent = fs.readFileSync(indexPath, "utf8");
  const errors: string[] = [];

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".md") || entry.name === "index.md") {
      continue;
    }
    if (!indexContent.includes(entry.name)) {
      errors.push(
        `Unindexed doc: ${path.join(dirRel, entry.name)} is not listed in ${path.join(dirRel, "index.md")}. Add an entry to keep progressive disclosure accurate.`,
      );
    }
  }
  return errors;
}

function main(): void {
  const mdFiles = [
    path.join(ROOT, "AGENTS.md"),
    path.join(ROOT, "ARCHITECTURE.md"),
    ...collectMarkdown(path.join(ROOT, "docs")),
  ].filter((f) => fs.existsSync(f));

  const errors = [
    ...checkLinks(mdFiles),
    ...checkIndexCoverage("docs/design-docs"),
    ...checkIndexCoverage("docs/product-specs"),
  ];

  if (errors.length > 0) {
    console.error(`\n[doc-garden] Found ${errors.length} documentation issue(s):\n`);
    for (const err of errors) {
      console.error(`  ✗ ${err}`);
    }
    process.exit(1);
  }

  console.log(`[doc-garden] OK — checked ${mdFiles.length} markdown file(s), all links and indexes clean.`);
}

main();
