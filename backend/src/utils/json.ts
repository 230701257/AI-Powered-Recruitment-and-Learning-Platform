/** mysql2 returns JSON/LONGTEXT columns as strings (MariaDB) or objects (MySQL JSON). */
export const parseJsonColumn = <T = unknown>(value: unknown): T | null => {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value as T;
  if (typeof value !== "string" || value.trim() === "") return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
};

/** Split "a, b; c\nd" or accept an array, returning trimmed unique non-empty items. */
export const toList = (value: unknown, max = 40): string[] => {
  const raw = Array.isArray(value)
    ? value.map(String)
    : typeof value === "string"
      ? value.split(/[,;\n]+/)
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const t = item.trim();
    const key = t.toLowerCase();
    if (t && !seen.has(key)) {
      seen.add(key);
      out.push(t.slice(0, 80));
    }
    if (out.length >= max) break;
  }
  return out;
};
