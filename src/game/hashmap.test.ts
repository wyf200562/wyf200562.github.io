import { describe, expect, it } from "vitest";
import { HashMap, LOAD_LIMIT } from "./hashmap";

describe("HashMap", () => {
  it("supports basic set / get / has / delete / size", () => {
    const map = new HashMap<string, number>();

    expect(map.size).toBe(0);
    expect(map.get("missing")).toBeUndefined();
    expect(map.has("missing")).toBe(false);
    expect(map.delete("missing")).toBe(false);

    map.set("hp", 10);
    map.set("mp", 5);

    expect(map.size).toBe(2);
    expect(map.get("hp")).toBe(10);
    expect(map.get("mp")).toBe(5);
    expect(map.has("hp")).toBe(true);

    map.set("hp", 20);
    expect(map.get("hp")).toBe(20);
    expect(map.size).toBe(2);
    expect(map.delete("hp")).toBe(true);
    expect(map.has("hp")).toBe(false);
    expect(map.size).toBe(1);

    map.set("hp", 30);
    expect(map.get("hp")).toBe(30);
    expect(map.size).toBe(2);
  });

  it("keeps string and number keys distinct", () => {
    const map = new HashMap<string | number, string>();

    map.set("1", "string-one");
    map.set(1, "number-one");

    expect(map.size).toBe(2);
    expect(map.get("1")).toBe("string-one");
    expect(map.get(1)).toBe("number-one");
  });

  it("uses the next prime as initial bucket count", () => {
    expect(new HashMap(4).bucketCount).toBe(5);
    expect(new HashMap(10).bucketCount).toBe(11);
    expect(new HashMap(0).bucketCount).toBe(3);
  });

  it("returns entries, keys and values consistent with contents", () => {
    const map = new HashMap<string, number>(3);
    map.set("a", 1);
    map.set("b", 2);
    map.set("c", 3);

    expect(map.entries()).toHaveLength(3);
    expect(map.entries().sort(([a], [b]) => a.localeCompare(b))).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 3],
    ]);
    expect(map.keys().sort()).toEqual(["a", "b", "c"]);
    expect(map.values().sort((a, b) => a - b)).toEqual([1, 2, 3]);
  });

  it("snapshot mirrors bucket layout and is a copy", () => {
    const map = new HashMap<string, number>(3);
    map.set("a", 1);
    map.set("b", 2);

    const snap = map.snapshot();
    expect(snap).toHaveLength(map.bucketCount);
    expect(snap.flat()).toHaveLength(2);

    snap.flat()[0][1] = 999;
    expect(map.values()).not.toContain(999);
  });

  it("rehashes when load exceeds LOAD_LIMIT and preserves all entries", () => {
    const map = new HashMap<string, number>(3);
    map.set("a", 1);
    map.set("b", 2);
    expect(map.rehashes).toBe(0);
    expect(map.bucketCount).toBe(3);

    map.set("c", 3);
    expect(map.count / map.bucketCount).toBeLessThanOrEqual(LOAD_LIMIT);
    expect(map.rehashes).toBe(1);
    expect(map.bucketCount).toBeGreaterThan(3);
    expect(map.size).toBe(3);
    expect(map.get("a")).toBe(1);
    expect(map.get("b")).toBe(2);
    expect(map.get("c")).toBe(3);
  });

  it("counts collisions and keeps collided entries reachable", () => {
    const map = new HashMap<string, number>(3);
    const buckets = map.bucketCount;
    const keysByBucket = new Map<number, string[]>();
    let pair: [string, string] | undefined;

    for (let i = 0; i < 100 && !pair; i++) {
      const key = `key-${i}`;
      const bucket = map.hashOf(key) % buckets;
      const sameBucket = keysByBucket.get(bucket) ?? [];
      if (sameBucket.length > 0) pair = [sameBucket[0], key];
      keysByBucket.set(bucket, [...sameBucket, key]);
    }

    if (!pair) throw new Error("expected to find two keys in the same bucket");
    map.set(pair[0], 1);
    map.set(pair[1], 2);

    expect(map.collisions).toBeGreaterThan(0);
    expect(map.get(pair[0])).toBe(1);
    expect(map.get(pair[1])).toBe(2);
    expect(map.snapshot().flat()).toHaveLength(2);
  });

  it("tracks probe statistics on get and set", () => {
    const map = new HashMap<string, number>(11);

    map.set("a", 1);
    expect(map.probeOps).toBe(1);
    expect(map.maxProbe).toBe(1);

    expect(map.get("a")).toBe(1);
    expect(map.get("missing")).toBeUndefined();
    expect(map.delete("missing")).toBe(false);

    const stats = map.stats();
    expect(map.probeOps).toBe(4);
    expect(stats.entries).toBe(1);
    expect(stats.buckets).toBe(11);
    expect(stats.load).toBeCloseTo(1 / 11);
    expect(stats.rehashes).toBe(0);
    expect(stats.maxProbe).toBeGreaterThanOrEqual(1);
    expect(stats.avgProbe).toBeCloseTo(map.probeTotal / map.probeOps);
  });

  it("stays consistent after many insertions and deletions", () => {
    const map = new HashMap<string, number>(7);
    for (let i = 0; i < 200; i++) map.set(`k${i}`, i);

    expect(map.size).toBe(200);
    for (let i = 0; i < 200; i++) expect(map.get(`k${i}`)).toBe(i);
    expect(map.rehashes).toBeGreaterThan(0);

    for (let i = 0; i < 200; i += 2) expect(map.delete(`k${i}`)).toBe(true);
    expect(map.size).toBe(100);
    for (let i = 0; i < 200; i++) {
      if (i % 2 === 0) expect(map.has(`k${i}`)).toBe(false);
      else expect(map.get(`k${i}`)).toBe(i);
    }
  });
});
