import fs from "node:fs";
import { z } from "zod";
import { safeParseJsonWithSchema } from "../../utils/zod-parse.js";
import type { SessionEntry } from "./types.js";

const SessionStoreSchema = z.record(z.string(), z.unknown()) as z.ZodType<
  Record<string, SessionEntry | undefined>
>;

const STORE_READ_CACHE_TTL_MS = 5_000;
const storeCache = new Map<
  string,
  { readAt: number; data: Record<string, SessionEntry | undefined> }
>();

export function clearSessionStoreReadOnlyCacheForTest(): void {
  storeCache.clear();
}

export function readSessionStoreReadOnly(
  storePath: string,
): Record<string, SessionEntry | undefined> {
  try {
    const now = Date.now();
    const cached = storeCache.get(storePath);
    if (cached && now - cached.readAt < STORE_READ_CACHE_TTL_MS) {
      return cached.data;
    }

    const raw = fs.readFileSync(storePath, "utf-8");
    if (!raw.trim()) {
      return {};
    }
    const parsed = safeParseJsonWithSchema(SessionStoreSchema, raw) ?? {};
    storeCache.set(storePath, { readAt: now, data: parsed });
    return parsed;
  } catch {
    return {};
  }
}
