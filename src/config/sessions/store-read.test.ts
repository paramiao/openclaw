import fs from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { withTempDir } from "../../test-helpers/temp-dir.js";
import { clearSessionStoreReadOnlyCacheForTest, readSessionStoreReadOnly } from "./store-read.js";

describe("readSessionStoreReadOnly", () => {
  beforeEach(() => {
    vi.useRealTimers();
    clearSessionStoreReadOnlyCacheForTest();
  });

  it("returns an empty store for malformed or non-object JSON", async () => {
    await withTempDir({ prefix: "openclaw-session-store-" }, async (dir) => {
      const storePath = path.join(dir, "sessions.json");

      await fs.writeFile(storePath, '["not-an-object"]\n', "utf8");
      expect(readSessionStoreReadOnly(storePath)).toEqual({});

      await fs.writeFile(storePath, '{"session-1":{"sessionId":"s1","updatedAt":1}}\n', "utf8");
      clearSessionStoreReadOnlyCacheForTest();
      expect(readSessionStoreReadOnly(storePath)).toMatchObject({
        "session-1": {
          sessionId: "s1",
          updatedAt: 1,
        },
      });
    });
  });

  it("reuses a recent cached read before reloading the store from disk", async () => {
    vi.useFakeTimers();
    await withTempDir({ prefix: "openclaw-session-store-cache-" }, async (dir) => {
      const storePath = path.join(dir, "sessions.json");

      await fs.writeFile(storePath, '{"session-1":{"sessionId":"s1","updatedAt":1}}\n', "utf8");
      expect(readSessionStoreReadOnly(storePath)).toMatchObject({
        "session-1": { sessionId: "s1", updatedAt: 1 },
      });

      await fs.writeFile(storePath, '{"session-1":{"sessionId":"s1","updatedAt":2}}\n', "utf8");
      expect(readSessionStoreReadOnly(storePath)).toMatchObject({
        "session-1": { sessionId: "s1", updatedAt: 1 },
      });

      vi.advanceTimersByTime(5_001);
      expect(readSessionStoreReadOnly(storePath)).toMatchObject({
        "session-1": { sessionId: "s1", updatedAt: 2 },
      });
    });
  });
});
