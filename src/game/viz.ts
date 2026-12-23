/**
 * 哈希表快照 / diff / 操作说明（从 web/main.ts 的 viz* 辅助函数移植）。
 * 原来的 diff 用 JS Map 做临时索引，这里也换成手写 HashMap，保持“游戏数据与表操作零内置 Map”的口径。
 */
import { HashMap } from "./hashmap";

export type VizTableKey = "items" | "inventory" | "sandbox";
export type VizOpKind = "insert" | "update" | "delete" | "move";
export type VizTone = "treasure" | "key" | "trap" | "bool" | "number" | "string";

export type VizEntry<V> = {
  key: string;
  raw: V;
  display: string;
  bucket: number;
  /** 链上位置（0 起）；探测次数 = pos + 1 */
  pos: number;
  hash: number;
};

export type VizSnapshot<V> = {
  bucketCount: number;
  buckets: Array<Array<[string, V]>>;
  entries: VizEntry<V>[];
};

export type VizChange = {
  table: VizTableKey;
  kind: VizOpKind;
  key: string;
  oldDisplay: string;
  newDisplay: string;
  bucket: number;
  probes: number;
  hash: number;
  oldBuckets: number;
  newBuckets: number;
};

export type VizOpInfo = {
  text: string;
  kind: "idle" | VizOpKind;
  rehashed: boolean;
};

export function formatVizValue(raw: unknown): string {
  if (raw === "treasure") return "T";
  if (raw === "key") return "K";
  if (raw === "trap") return "^";
  if (typeof raw === "boolean") return raw ? "true" : "false";
  return String(raw);
}

export function vizTone(raw: unknown): VizTone {
  if (raw === "treasure") return "treasure";
  if (raw === "key") return "key";
  if (raw === "trap") return "trap";
  if (typeof raw === "boolean") return "bool";
  if (typeof raw === "number") return "number";
  return "string";
}

/** 把 32 位 hash 显示为 0xXXXXXXXX */
export function hexHash(hash: number): string {
  return "0x" + (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

export function snapshotTable<V>(
  hm: HashMap<string, V>,
  display: (raw: V) => string = formatVizValue,
): VizSnapshot<V> {
  const buckets = hm.snapshot();
  const entries: VizEntry<V>[] = [];
  for (let b = 0; b < buckets.length; b++) {
    const chain = buckets[b];
    for (let p = 0; p < chain.length; p++) {
      const raw = chain[p][1];
      entries.push({
        key: chain[p][0],
        raw,
        display: display(raw),
        bucket: b,
        pos: p,
        hash: hm.hashOf(chain[p][0]),
      });
    }
  }
  return { bucketCount: buckets.length, buckets, entries };
}

/** 对比操作前后的快照，推断 insert / update / delete / move(rehash) 并记录探测次数 */
export function diffSnapshots<V>(
  table: VizTableKey,
  before: VizSnapshot<V>,
  after: VizSnapshot<V>,
  hashOf: (key: string) => number,
): VizChange[] {
  const changes: VizChange[] = [];
  const oldByKey = new HashMap<string, VizEntry<V>>(before.entries.length * 2 + 5);
  const newByKey = new HashMap<string, VizEntry<V>>(after.entries.length * 2 + 5);
  for (const e of before.entries) oldByKey.set(e.key, e);
  for (const e of after.entries) newByKey.set(e.key, e);
  const rehashed = before.bucketCount !== after.bucketCount;
  const oldBuckets = before.bucketCount;
  const newBuckets = after.bucketCount;

  for (const ne of after.entries) {
    const oe = oldByKey.get(ne.key);
    if (!oe) {
      changes.push({
        table,
        kind: "insert",
        key: ne.key,
        oldDisplay: "",
        newDisplay: ne.display,
        bucket: ne.bucket,
        probes: ne.pos + 1,
        hash: ne.hash,
        oldBuckets,
        newBuckets,
      });
    } else if (oe.display !== ne.display) {
      changes.push({
        table,
        kind: "update",
        key: ne.key,
        oldDisplay: oe.display,
        newDisplay: ne.display,
        bucket: ne.bucket,
        probes: ne.pos + 1,
        hash: ne.hash,
        oldBuckets,
        newBuckets,
      });
    } else if (rehashed) {
      changes.push({
        table,
        kind: "move",
        key: ne.key,
        oldDisplay: oe.display,
        newDisplay: ne.display,
        bucket: ne.bucket,
        probes: ne.pos + 1,
        hash: ne.hash,
        oldBuckets,
        newBuckets,
      });
    }
  }
  for (const oe of before.entries) {
    if (!newByKey.has(oe.key)) {
      changes.push({
        table,
        kind: "delete",
        key: oe.key,
        oldDisplay: oe.display,
        newDisplay: "",
        bucket: oe.bucket,
        probes: oe.pos + 1,
        hash: hashOf(oe.key),
        oldBuckets,
        newBuckets,
      });
    }
  }
  return changes;
}

/** 例：set("12,4", "T") · hash % 11 = 3 · 探测 2 次 · 冲突 */
export function describeVizChange(c: VizChange): string {
  const op = c.kind === "delete" ? "delete" : c.kind === "move" ? "move" : "set";
  const valuePart =
    c.kind === "delete"
      ? ""
      : c.kind === "update"
        ? `, ${JSON.stringify(c.oldDisplay)} → ${JSON.stringify(c.newDisplay)}`
        : `, ${JSON.stringify(c.newDisplay)}`;
  const collision = c.probes > 1 ? " · 冲突" : "";
  const where =
    c.kind === "delete" ? `hash % ${c.oldBuckets} = ${c.bucket}` : `hash % ${c.newBuckets} = ${c.bucket}`;
  return `${op}(${JSON.stringify(c.key)}${valuePart}) · ${where} · 探测 ${c.probes} 次${collision}`;
}

/** 把一组 changes 归纳成卡片底部的一行操作说明 */
export function opInfoForChanges(changes: VizChange[], idleText: string): VizOpInfo {
  let info: VizOpInfo = { text: idleText, kind: "idle", rehashed: false };
  for (const c of changes) {
    const rehashed = c.oldBuckets !== c.newBuckets;
    if (c.kind === "move") {
      info = {
        text: `rehash：Bucket 数量 ${c.oldBuckets} → ${c.newBuckets}，${JSON.stringify(c.key)} 重新计算 index 落到桶 #${c.bucket}`,
        kind: "move",
        rehashed,
      };
      continue;
    }
    const text = describeVizChange(c);
    info = {
      text: rehashed ? `${text} · 触发扩容 ${c.oldBuckets} → ${c.newBuckets}，全量 rehash` : text,
      kind: c.kind,
      rehashed,
    };
  }
  return info;
}

/** 从快照里找某条记录（sandbox 的 trace 用） */
export function findEntry<V>(snapshot: VizSnapshot<V>, key: string): VizEntry<V> | null {
  const index = new HashMap<string, number>(snapshot.entries.length * 2 + 5);
  for (let i = 0; i < snapshot.entries.length; i++) index.set(snapshot.entries[i].key, i);
  const at = index.get(key);
  return at === undefined ? null : snapshot.entries[at];
}
