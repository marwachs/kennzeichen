import raw from "./districts.json";
import type { District } from "./types";

export const DISTRICTS: District[] = raw as District[];

const BY_CODE = new Map(DISTRICTS.map((d) => [d.code, d]));

export function lookupDistrict(code: string): District | null {
  return BY_CODE.get(code) ?? null;
}

export function searchDistricts(query: string, limit = 8): District[] {
  const q = query.trim().toLocaleUpperCase("de-DE");
  if (!q) return [];
  const starts: District[] = [];
  const contains: District[] = [];
  for (const d of DISTRICTS) {
    if (d.code.startsWith(q)) starts.push(d);
    else if (d.name.toLocaleUpperCase("de-DE").includes(q) || d.code.includes(q)) {
      contains.push(d);
    }
    if (starts.length >= limit) break;
  }
  return [...starts, ...contains].slice(0, limit);
}
