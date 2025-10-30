export type RawGoodEntry = number | { index: unknown; tieGroup?: unknown };
export type RawIndexEntry = number | { index: unknown };

export interface ImportGoodEntry {
  index: number;
  tieGroup?: string;
}

export interface ImportPayload {
  good: ImportGoodEntry[];
  okay: number[];
  broken: number[];
}

export function normalizeImportPayload(value: unknown): ImportPayload {
  let source = value;
  if (Array.isArray(source)) {
    if (source.length === 0) {
      throw new Error("Import array must contain at least one object");
    }
    source = source[0];
  }
  if (!source || typeof source !== "object") {
    throw new Error("Import payload must be an object");
  }
  const obj = source as Record<string, unknown>;
  const rawGood = Array.isArray(obj.good) ? (obj.good as RawGoodEntry[]) : [];
  const rawOkay = Array.isArray(obj.okay) ? (obj.okay as RawIndexEntry[]) : [];
  const rawBroken = Array.isArray(obj.broken) ? (obj.broken as RawIndexEntry[]) : [];

  const used = new Map<number, string>();
  const registerIndex = (index: number, category: string) => {
    if (!Number.isInteger(index) || index < 0) {
      throw new Error(`Invalid index "${index}" in ${category}`);
    }
    if (used.has(index)) {
      throw new Error(`Index ${index} appears multiple times (already seen in ${used.get(index)})`);
    }
    used.set(index, category);
  };

  const good: ImportGoodEntry[] = rawGood.map((entry, position) => {
    let index: number | undefined;
    let tieGroup: string | undefined;
    if (typeof entry === "number") {
      index = entry;
    } else if (entry && typeof entry === "object") {
      const candidate = (entry as { index?: unknown }).index;
      if (!Number.isInteger(candidate)) {
        throw new Error(`Missing or invalid index for good entry at position ${position}`);
      }
      index = Number(candidate);
      if ("tieGroup" in entry && (entry as { tieGroup?: unknown }).tieGroup !== undefined) {
        tieGroup = String((entry as { tieGroup?: unknown }).tieGroup);
      }
    } else {
      throw new Error(`Unsupported good entry at position ${position}`);
    }
    registerIndex(index, "good");
    return tieGroup ? { index, tieGroup } : { index };
  });

  const normalizeIndexArray = (items: RawIndexEntry[], category: string): number[] =>
    items.map((entry, position) => {
      let index: number | undefined;
      if (typeof entry === "number") {
        index = entry;
      } else if (entry && typeof entry === "object") {
        const candidate = (entry as { index?: unknown }).index;
        if (!Number.isInteger(candidate)) {
          throw new Error(`Missing or invalid index for ${category} entry at position ${position}`);
        }
        index = Number(candidate);
      } else {
        throw new Error(`Unsupported ${category} entry at position ${position}`);
      }
      registerIndex(index, category);
      return index;
    });

  const okay = normalizeIndexArray(rawOkay, "okay");
  const broken = normalizeIndexArray(rawBroken, "broken");

  return { good, okay, broken };
}
