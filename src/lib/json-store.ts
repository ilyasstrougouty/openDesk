import fs from "node:fs";
import path from "node:path";

/**
 * Resolves the directory used for local OpenDesk JSON persistence.
 * Tests may override via OPENDESK_DATA_DIR for full isolation.
 */
export function resolveDataDir(): string {
  const override = process.env.OPENDESK_DATA_DIR?.trim();
  if (override) {
    return path.resolve(override);
  }
  return path.join(process.cwd(), ".opendesk-data");
}

export function readJsonFile<T>(fileName: string, fallback: T): T {
  try {
    const filePath = path.join(resolveDataDir(), fileName);
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJsonFile<T>(fileName: string, data: T): void {
  const dir = resolveDataDir();
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, fileName);
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tempPath, filePath);
}
