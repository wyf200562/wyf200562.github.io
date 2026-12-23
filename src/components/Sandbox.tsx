import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eraser, Plus, Sparkles, Square, Trash, WandSparkles } from "lucide-react";
import { HashTableCard } from "@/components/HashVisualizer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HashMap, type HashStats } from "@/game/hashmap";
import {
  diffSnapshots,
  findEntry,
  hexHash,
  opInfoForChanges,
  snapshotTable,
  type VizChange,
  type VizOpInfo,
  type VizSnapshot,
} from "@/game/viz";
import { cn } from "@/lib/utils";

const INITIAL_BUCKETS = 5;
const AUTO_INTERVAL = 760;
/** 固定键序列：5 桶时第 4 个键触发 5 → 11；插到第 9 个键触发 11 → 23 */
const AUTO_KEYS = [
  "alice",
  "bob",
  "carol",
  "dave",
  "erin",
  "frank",
  "grace",
  "heidi",
  "ivan",
  "judy",
  "mason",
  "oscar",
];

const IDLE_OP: VizOpInfo = {
  text: "等待操作：输入 key / value 插入，或点「连续插入直到扩容」观察 5 → 11 → 23 的扩桶动画",
  kind: "idle",
  rehashed: false,
};

type TraceKind = "hash" | "index" | "probe" | "ok" | "warn" | "rehash" | "err";
type TraceLine = { id: number; text: string; kind: TraceKind };

type SandboxState = {
  snapshot: VizSnapshot<string>;
  stats: HashStats;
  changes: VizChange[];
  op: VizOpInfo;
  trace: TraceLine[];
};

const TRACE_STYLE: Record<TraceKind, string> = {
  hash: "border-white/[0.05] bg-white/[0.02] text-violet-100/85",
  index: "border-white/[0.05] bg-white/[0.02] text-sky-100/85",
  probe: "border-amber-300/15 bg-amber-300/[0.04] text-amber-100/85",
  ok: "border-emerald-400/20 bg-emerald-400/[0.05] text-emerald-100/90",
  warn: "border-amber-400/25 bg-amber-400/[0.06] text-amber-100/90",
  rehash:
    "border-violet-400/40 bg-violet-400/[0.1] text-violet-100 shadow-[0_0_18px_-8px_rgba(167,139,250,0.8)]",
  err: "border-rose-400/25 bg-rose-400/[0.06] text-rose-100/90",
};

const TRACE_DOT: Record<TraceKind, string> = {
  hash: "bg-violet-400",
  index: "bg-sky-400",
  probe: "bg-amber-400",
  ok: "bg-emerald-400",
  warn: "bg-amber-300",
  rehash: "bg-violet-300 shadow-[0_0_8px_rgba(167,139,250,0.9)]",
  err: "bg-rose-400",
};

type PendingLine = { text: string; kind: TraceKind };

function makeInitialState(hm: HashMap<string, string>): SandboxState {
  return {
    snapshot: snapshotTable(hm, (v) => v),
    stats: hm.stats(),
    changes: [],
    op: IDLE_OP,
    trace: [
      {
        id: -2,
        text: "沙盒表独立于游戏：初始 Bucket 数量 5，扩容阈值 Load Factor 0.75。",
        kind: "hash",
      },
      {
        id: -1,
        text: "Bucket 数量为 5 时，插入第 4 个元素会让 Load Factor = 0.800 > 0.75，触发扩容 5 → 11 并全量 rehash。",
        kind: "index",
      },
    ],
  };
}

/**
 * 沙盒实验：一张从 5 个 Bucket 起步的小 HashMap。
 * 游戏里的 items / inventory 太小不会触发扩容，这里可以手动或自动插入到 0.75 以上，
 * 亲眼看 Motion 的 FLIP 动画把节点从旧桶搬到新桶。
 */
export function Sandbox() {
  const [hm, setHm] = useState<HashMap<string, string>>(() => new HashMap<string, string>(INITIAL_BUCKETS));
  const [state, setState] = useState<SandboxState>(() => makeInitialState(hm));
  const [keyInput, setKeyInput] = useState("");
  const [valueInput, setValueInput] = useState("");
  const [autoRunning, setAutoRunning] = useState(false);
  const traceIdRef = useRef(0);

  const pushLines = useCallback((lines: PendingLine[]): TraceLine[] => {
    const created: TraceLine[] = [];
    for (const line of lines) {
      traceIdRef.current += 1;
      created.push({ id: traceIdRef.current, text: line.text, kind: line.kind });
    }
    return created;
  }, []);

  const runSet = useCallback(
    (rawKey: string, rawValue: string): { ok: boolean; rehashed: boolean } => {
      const key = rawKey.trim();
      if (!key) {
        setState((prev) => ({
          ...prev,
          trace: [
            ...pushLines([{ text: "key 不能为空，本次未执行 set。", kind: "err" }]),
            ...prev.trace,
          ].slice(0, 60),
        }));
        return { ok: false, rehashed: false };
      }
      const value = rawValue.trim() === "" ? "(空)" : rawValue.trim();
      const before = snapshotTable(hm, (v) => v);
      const existed = hm.has(key);
      hm.set(key, value);
      const after = snapshotTable(hm, (v) => v);
      const changes = diffSnapshots("sandbox", before, after, (k) => hm.hashOf(k));
      const stats = hm.stats();
      const rehashed = before.bucketCount !== after.bucketCount;
      const entry = findEntry(after, key);

      const lines: PendingLine[] = [];
      if (entry) {
        const probes = entry.pos + 1;
        lines.push({
          text: `hash(${JSON.stringify(key)}) = ${hexHash(entry.hash)}（十进制 ${entry.hash}）`,
          kind: "hash",
        });
        lines.push({
          text: `index = hash % ${rehashed ? after.bucketCount : before.bucketCount} = ${entry.bucket}`,
          kind: "index",
        });
        if (existed) {
          lines.push({ text: `键已存在 → 覆盖为 ${JSON.stringify(value)}（探测 ${probes} 次）`, kind: "ok" });
        } else if (probes > 1) {
          lines.push({
            text: `桶 #${entry.bucket} 已有 ${probes - 1} 个元素 → 冲突，追加到链尾（探测 ${probes} 次）`,
            kind: "warn",
          });
        } else {
          lines.push({ text: `桶 #${entry.bucket} 为空 → 直接放入（探测 1 次）`, kind: "ok" });
        }
      }
      if (rehashed) {
        lines.push({
          text: `Load Factor = ${after.entries.length} / ${before.bucketCount} = ${(after.entries.length / before.bucketCount).toFixed(3)} > 0.75`,
          kind: "warn",
        });
        lines.push({
          text: `触发扩容：Bucket 数量 ${before.bucketCount} → ${after.bucketCount}（原桶数 × 2 = ${before.bucketCount * 2} 取下一个素数），全量 rehash ${after.entries.length} 个元素`,
          kind: "rehash",
        });
        lines.push({
          text: `rehash 后所有元素按新 Bucket 数量重新取模：index = hash % ${after.bucketCount}，留意节点“飞”到新桶`,
          kind: "rehash",
        });
      }

      const diffOp = opInfoForChanges(changes, IDLE_OP.text);
      const op: VizOpInfo =
        diffOp.kind !== "idle"
          ? diffOp
          : {
              text: `set(${JSON.stringify(key)}, ${JSON.stringify(value)}) · hash % ${after.bucketCount} = ${entry ? entry.bucket : "?"} · 探测 ${entry ? entry.pos + 1 : 1} 次（值未变化）`,
              kind: "update",
              rehashed,
            };

      const created = pushLines(lines);
      setState((prev) => ({
        snapshot: after,
        stats,
        changes,
        op,
        trace: [...created, ...prev.trace].slice(0, 60),
      }));
      return { ok: true, rehashed };
    },
    [hm, pushLines],
  );

  const runDelete = useCallback(
    (rawKey: string): void => {
      const key = rawKey.trim();
      if (!key) {
        setState((prev) => ({
          ...prev,
          trace: [
            ...pushLines([{ text: "key 不能为空，本次未执行 delete。", kind: "err" }]),
            ...prev.trace,
          ].slice(0, 60),
        }));
        return;
      }
      const before = snapshotTable(hm, (v) => v);
      const target = findEntry(before, key);
      const bucket = target ? target.bucket : hm.hashOf(key) % before.bucketCount;
      const chainLen = before.buckets[bucket]?.length ?? 0;
      const probes = target ? target.pos + 1 : chainLen + 1;
      const deleted = hm.delete(key);
      const after = snapshotTable(hm, (v) => v);
      const changes = diffSnapshots("sandbox", before, after, (k) => hm.hashOf(k));
      const stats = hm.stats();

      const lines: PendingLine[] = [
        {
          text: `hash(${JSON.stringify(key)}) = ${hexHash(hm.hashOf(key))}（十进制 ${hm.hashOf(key)}）`,
          kind: "hash",
        },
        { text: `index = hash % ${after.bucketCount} = ${bucket}`, kind: "index" },
      ];
      if (deleted) {
        lines.push({ text: `删除成功：从桶 #${bucket} 的链表中移除（探测 ${probes} 次）`, kind: "ok" });
      } else {
        lines.push({ text: `未找到该键 → delete 返回 false，链表不变（探测 ${probes} 次）`, kind: "err" });
      }

      const diffOp = opInfoForChanges(changes, IDLE_OP.text);
      const op: VizOpInfo = deleted
        ? diffOp
        : {
            text: `delete(${JSON.stringify(key)}) 未命中 · hash % ${after.bucketCount} = ${bucket} · 探测 ${probes} 次`,
            kind: "delete",
            rehashed: false,
          };

      const created = pushLines(lines);
      setState((prev) => ({
        snapshot: after,
        stats,
        changes,
        op,
        trace: [...created, ...prev.trace].slice(0, 60),
      }));
    },
    [hm, pushLines],
  );

  const runClear = useCallback((): void => {
    const fresh = new HashMap<string, string>(INITIAL_BUCKETS);
    const created = pushLines([
      {
        text: `已清空：重建 Bucket 数量 ${INITIAL_BUCKETS} 的空表（扩容次数、探测统计一并归零）。`,
        kind: "ok",
      },
    ]);
    setAutoRunning(false);
    setHm(fresh);
    setState((prev) => ({
      snapshot: snapshotTable(fresh, (v) => v),
      stats: fresh.stats(),
      changes: [],
      op: {
        text: `已清空并重建空表 · Bucket 数量 ${INITIAL_BUCKETS} · Load Factor 0.000`,
        kind: "delete",
        rehashed: false,
      },
      trace: [...created, ...prev.trace].slice(0, 60),
    }));
  }, [pushLines]);

  const runAuto = useCallback((): void => {
    if (autoRunning) {
      setAutoRunning(false);
      return;
    }
    if (hm.count >= AUTO_KEYS.length) {
      setState((prev) => ({
        ...prev,
        trace: [
          ...pushLines([
            { text: `沙盒表已放满 ${AUTO_KEYS.length} 个键，点「清空」后可重新演示扩容。`, kind: "err" },
          ]),
          ...prev.trace,
        ].slice(0, 60),
      }));
      return;
    }
    setAutoRunning(true);
  }, [autoRunning, hm.count, pushLines]);

  const entryCount = state.stats.entries;
  const nextAutoKey = AUTO_KEYS[entryCount];

  // 自动插入：每次插入后 entryCount 变化 → effect 重新排一个 setTimeout，形成 760ms 一步的节奏
  useEffect(() => {
    if (!autoRunning) return;
    const timer = window.setTimeout(() => {
      if (!nextAutoKey) {
        setAutoRunning(false);
        return;
      }
      const result = runSet(nextAutoKey, `v${entryCount + 1}`);
      if (!result.ok || result.rehashed || entryCount + 1 >= AUTO_KEYS.length) setAutoRunning(false);
    }, AUTO_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [autoRunning, nextAutoKey, entryCount, runSet]);

  const handleSubmit = (ev: FormEvent<HTMLFormElement>): void => {
    ev.preventDefault();
    const result = runSet(keyInput, valueInput);
    if (result.ok) setKeyInput("");
  };

  return (
    <div className="flex flex-col gap-5">
      {/* 可视化占满整行：23 个 Bucket 在桌面端也能一屏排开 */}
      <HashTableCard
        tableId="sandbox"
        title="沙盒表"
        code="HashMap<string, string>"
        snapshot={state.snapshot}
        stats={state.stats}
        changes={state.changes}
        op={state.op}
        minBucketWidth={44}
        description="初始 Bucket 数量 5，可反复触发 5 → 11 → 23 的扩容；节点带 layoutId，rehash 后会平滑“飞”到新桶。"
      />

      <div className="grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <Card className="gap-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <WandSparkles className="size-4 text-amber-300" />
              沙盒控制台
            </CardTitle>
            <CardDescription>
              一张从 5 个 Bucket 起步的手写 HashMap：自己插几个键，把 Load Factor 推过 0.75 触发扩容。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <form className="flex flex-col gap-2.5" onSubmit={handleSubmit}>
              <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                key（string）
                <input
                  value={keyInput}
                  onChange={(ev) => setKeyInput(ev.target.value)}
                  placeholder="例如 apple"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-10 w-full rounded-lg border border-input bg-background/60 px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/45 focus:border-primary/50 focus:ring-2 focus:ring-ring/25"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                value（string）
                <input
                  value={valueInput}
                  onChange={(ev) => setValueInput(ev.target.value)}
                  placeholder="例如 100（留空记为 (空)）"
                  autoComplete="off"
                  spellCheck={false}
                  className="h-10 w-full rounded-lg border border-input bg-background/60 px-3 font-mono text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/45 focus:border-primary/50 focus:ring-2 focus:ring-ring/25"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <Button type="submit" size="sm" className="h-9">
                  <Plus /> 插入 / 更新
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 border-rose-400/25 text-rose-200 hover:border-rose-400/50 hover:bg-rose-400/10"
                  disabled={keyInput.trim() === ""}
                  onClick={() => runDelete(keyInput)}
                >
                  <Trash /> 删除该 key
                </Button>
              </div>
            </form>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant={autoRunning ? "secondary" : "default"}
                className="h-10 w-full"
                onClick={runAuto}
              >
                {autoRunning ? (
                  <>
                    <Square className="fill-current" /> 停止自动插入
                  </>
                ) : (
                  <>
                    <WandSparkles /> 连续插入直到扩容
                  </>
                )}
              </Button>
              <Button type="button" variant="ghost" className="h-9 w-full" onClick={runClear}>
                <Eraser /> 清空并重建空表
              </Button>
            </div>

            <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.04] px-3 py-2.5 text-xs leading-relaxed text-amber-100/80">
              <span className="text-amber-200">set(key, value)</span>：键不存在就插入链尾，存在就覆盖；
              插入后若 <span className="font-mono">元素数量 / Bucket 数量 &gt; 0.75</span>，立即把 Bucket
              数量翻倍找下一个素数并全量 rehash。
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0 gap-3 overflow-hidden">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-amber-300" />
              操作轨迹
            </CardTitle>
            <CardDescription>
              每次 set / delete 的 hash → 取模 → 探测 / 冲突 / 扩容过程，最新记录在最上方
            </CardDescription>
            <CardAction>
              <Badge variant="outline" className="font-mono">
                最近 {state.trace.length} 行
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <div className="thin-scroll flex max-h-[300px] flex-col gap-1.5 overflow-y-auto pr-1 font-mono text-xs leading-relaxed">
              <AnimatePresence initial={false} mode="popLayout">
                {state.trace.map((line) => (
                  <motion.div
                    key={line.id}
                    layout
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border px-2.5 py-1.5",
                      TRACE_STYLE[line.kind],
                    )}
                  >
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", TRACE_DOT[line.kind])} />
                    <span className="min-w-0 break-words">{line.text}</span>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
