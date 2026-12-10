import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

const LAYER_ORDER = [
  "types",
  "config",
  "repo",
  "service",
  "runtime",
  "ui",
] as const;

type Layer = (typeof LAYER_ORDER)[number];

const LAYER_INDEX = new Map<Layer, number>(
  LAYER_ORDER.map((layer, index) => [layer, index]),
);

const ALLOWED_LAYERS: Record<Layer, ReadonlySet<Layer>> = {
  types: new Set(["types"]),
  config: new Set(["types", "config"]),
  repo: new Set(["types", "config", "repo"]),
  service: new Set(["types", "config", "repo", "service"]),
  runtime: new Set(["types", "config", "repo", "service", "runtime"]),
  ui: new Set(["types", "config", "service", "runtime", "ui"]),
};

const NON_DOMAIN_DIRS = new Set(["app", "styles", "lib", "components"]);

interface Violation {
  file: string;
  importPath: string;
  reason: string;
  remediation: string;
}

function collectFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function extractImports(source: string): string[] {
  const imports: string[] = [];
  const regex = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(source)) !== null) {
    imports.push(match[1]);
  }
  return imports;
}

function parseDomainAndLayer(filePath: string): { domain: string; layer: Layer } | null {
  const rel = path.relative(SRC_DIR, filePath).split(path.sep);
  if (rel.length < 3) return null;
  const [domain, maybeLayer] = rel;
  if (NON_DOMAIN_DIRS.has(domain)) return null;
  if (!LAYER_INDEX.has(maybeLayer as Layer)) return null;
  return { domain, layer: maybeLayer as Layer };
}

function resolveImportToSrc(fromFile: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) {
    return path.join(SRC_DIR, specifier.slice(2));
  }
  if (specifier.startsWith(".")) {
    return path.resolve(path.dirname(fromFile), specifier);
  }
  return null;
}

function main(): void {
  const files = collectFiles(SRC_DIR);
  const violations: Violation[] = [];

  for (const file of files) {
    const sourceInfo = parseDomainAndLayer(file);
    if (!sourceInfo) continue;

    const content = fs.readFileSync(file, "utf8");
    const imports = extractImports(content);

    for (const specifier of imports) {
      const resolved = resolveImportToSrc(file, specifier);
      if (!resolved) continue;

      const relToSrc = path.relative(SRC_DIR, resolved);
      if (relToSrc.startsWith("..")) continue;

      const parts = relToSrc.split(path.sep);
      if (parts.length < 2) continue;

      const targetDomain = parts[0];
      if (NON_DOMAIN_DIRS.has(targetDomain)) continue;

      const targetLayer = parts[1] as Layer;
      if (!LAYER_INDEX.has(targetLayer)) continue;

      if (targetDomain === sourceInfo.domain) {
        if (!ALLOWED_LAYERS[sourceInfo.layer].has(targetLayer)) {
          violations.push({
            file: path.relative(ROOT, file),
            importPath: specifier,
            reason: `Layer violation in domain "${sourceInfo.domain}": "${sourceInfo.layer}/" cannot import from "${targetLayer}/".`,
            remediation: `Move shared types down to "src/${sourceInfo.domain}/types/" or respect the unidirectional order: types -> config -> repo -> service -> runtime -> ui (and ui/ must go through service/ or runtime/, never repo/).`,
          });
        }
      } else {
        if (targetLayer === "repo") {
          violations.push({
            file: path.relative(ROOT, file),
            importPath: specifier,
            reason: `Cross-domain violation: "${sourceInfo.domain}/${sourceInfo.layer}" deep-imported "${targetDomain}/repo/".`,
            remediation: `Import only from "${targetDomain}/types/" or "${targetDomain}/service/" (public domain boundary). Never access another domain's repo/ directly.`,
          });
        }
      }
    }
  }

  if (violations.length > 0) {
    console.error(`\n[arch-lint] Found ${violations.length} architecture violation(s):\n`);
    for (const v of violations) {
      console.error(`  ✗ ${v.file}`);
      console.error(`    Import: ${v.importPath}`);
      console.error(`    Rule:   ${v.reason}`);
      console.error(`    Fix:    ${v.remediation}\n`);
    }
    process.exit(1);
  }

  console.log(`[arch-lint] OK — checked ${files.length} source file(s), 0 layer violations.`);
}

main();
