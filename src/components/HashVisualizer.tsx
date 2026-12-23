import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { BorderBeam } from "@/components/magicui/border-beam";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { HashMap, LOAD_LIMIT, type HashStats } from "@/game/hashmap";
import {
  hexHash,
  vizTone,
  type VizChange,
  type VizEntry,
  type VizOpInfo,
  type VizOpKind,
  type VizSnapshot,
  type VizTone,
} from "@/game/viz";
import { cn } from "@/lib/utils";

const TONE_TEXT: Record<VizTone, string> = {
  treasure: "text-amber-300",
  key: "text-cyan-300",
  trap: "text-rose-400",
  bool: "text-violet-300",
  number: "text-emerald-300",
  string: "text-sky-200",
};

const NODE_CHANGE_STYLE: Record<VizOpKind, string> = {
  insert: "border-emerald-300/70 bg-emerald-400/10 shadow-[0_0_20px_-5px_rgba(52,211,153,0.8)]",
  update: "border-sky-300/70 bg-sky-400/10 shadow-[0_0_20px_-5px_rgba(56,189,248,0.8)]",
  move: "border-violet-300/70 bg-violet-400/10 shadow-[0_0_20px_-5px_rgba(167,139,250,0.8)]",
  delete: "border-rose-300/70 bg-rose-400/10",
};

const OP_STYLE: Record<VizOpInfo["kind"], string> = {
  idle: "border-white/[0.05] bg-white/[0.02] text-muted-foreground",
  insert: "border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-100/90",
  update: "border-sky-400/25 bg-sky-400/[0.06] text-sky-100/90",
  delete: "border-rose-400/25 bg-rose-400/[0.06] text-rose-100/90",
  move: "border-violet-400/30 bg-violet-400/[0.08] text-violet-100/90",
};

const OP_DOT: Record<VizOpInfo["kind"], string> = {
  idle: "bg-muted-foreground/50",
  insert: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]",
  update: "bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.8)]",
  delete: "bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.8)]",
  move: "bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.8)]",
};

type HashVisualizerProps<V> = {
  /** 同一页面多个表时保证 layoutId 不冲突 */
  tableId: string;
  snapshot: VizSnapshot<V>;
  changes: VizChange[];
  op: VizOpInfo;
  minBucketWidth?: number;
};

/**
 * 哈希表可视化：桶列 + 链地址法链。
 * - LayoutGroup + layoutId：同一元素在 rehash 后从旧桶“飞”到新桶（FLIP），桶列本身用 layout 重新排布
 * - AnimatePresence：新元素缩放淡入，删除的元素模糊淡出
 * - 节点悬浮 Tooltip 展示 hash / index / 探测次数
 */
export function HashVisualizer<V>({
  tableId,
  snapshot,
  changes,
  op,
  minBucketWidth = 0,
}: HashVisualizerProps<V>) {
  const cols = snapshot.bucketCount;
  const changeByKey = new HashMap<string, VizChange>(changes.length * 2 + 5);
  const hitBuckets = new HashMap<number, boolean>(changes.length * 2 + 5);
  const entryByKey = new HashMap<string, VizEntry<V>>(snapshot.entries.length * 2 + 5);
  for (const c of changes) {
    if (c.kind !== "delete") changeByKey.set(c.key, c);
    hitBuckets.set(c.bucket, true);
  }
  for (const e of snapshot.entries) entryByKey.set(e.key, e);

  return (
    <div className="flex flex-col gap-2">
      <LayoutGroup id={tableId}>
        <div className="thin-scroll overflow-x-auto pb-0.5">
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(${minBucketWidth}px, 1fr))` }}
          >
            {snapshot.buckets.map((chain, b) => {
              const hit = hitBuckets.has(b);
              return (
                <motion.div
                  layout
                  key={`${tableId}-bucket-${b}`}
                  transition={{ layout: { type: "spring", stiffness: 300, damping: 30 } }}
                  className={cn(
                    "flex min-w-0 flex-col gap-1 rounded-lg border px-0.5 pt-1 pb-1.5",
                    chain.length === 0
                      ? "border-white/[0.05] bg-white/[0.015]"
                      : "border-violet-300/15 bg-violet-400/[0.04]",
                    hit &&
                      "border-amber-300/55 bg-amber-300/[0.06] shadow-[0_0_24px_-8px_rgba(251,191,36,0.65)]",
                  )}
                >
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={cn(
                          "mx-auto flex h-5 min-w-7 cursor-help items-center justify-center rounded-md border px-1 font-mono text-[10.5px] font-semibold",
                          hit
                            ? "border-amber-300/40 bg-amber-300/10 text-amber-200"
                            : "border-white/5 bg-white/[0.03] text-muted-foreground",
                        )}
                      >
                        #{b}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      桶 #{b}：链地址法链表现有 {chain.length} 个元素{hit ? " · 本次操作命中" : ""}
                    </TooltipContent>
                  </Tooltip>

                  <div className="flex min-h-8 flex-col gap-1">
                    <AnimatePresence initial={false} mode="popLayout">
                      {chain.map(([key, raw], pos) => {
                        const change = changeByKey.get(key);
                        const entry = entryByKey.get(key);
                        const tone = vizTone(raw);
                        const display = entry ? entry.display : String(raw);
                        return (
                          <motion.div
                            key={key}
                            layoutId={`${tableId}-node-${key}`}
                            layout
                            initial={{ opacity: 0, scale: 0.5, y: -10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.5, filter: "blur(4px)" }}
                            transition={{ type: "spring", stiffness: 430, damping: 32 }}
                            className={cn(
                              "flex min-w-0 flex-col items-center rounded-md border px-0.5 py-1 text-center",
                              change
                                ? NODE_CHANGE_STYLE[change.kind]
                                : "border-white/[0.07] bg-white/[0.035]",
                            )}
                          >
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex w-full cursor-help flex-col items-center gap-0.5">
                                  <span className="max-w-full truncate font-mono text-[10px] leading-tight text-amber-50/75">
                                    {key}
                                  </span>
                                  <span
                                    className={cn(
                                      "max-w-full truncate text-[13.5px] leading-tight font-bold",
                                      TONE_TEXT[tone],
                                    )}
                                  >
                                    {display}
                                  </span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="w-64">
                                <div className="space-y-1">
                                  <div className="font-mono text-[13px] font-semibold text-amber-100">
                                    "{key}" → {display}
                                  </div>
                                  {entry && (
                                    <>
                                      <div>
                                        hash ={" "}
                                        <span className="font-mono text-violet-300">
                                          {hexHash(entry.hash)}
                                        </span>
                                        （{entry.hash}）
                                      </div>
                                      <div>
                                        index = hash % {cols} ={" "}
                                        <span className="text-amber-200">{entry.bucket}</span>（当前 Bucket
                                        数量 {cols}）
                                      </div>
                                      <div>
                                        链上第 {pos + 1} 个 → 探测 {pos + 1} 次{pos > 0 ? "（发生冲突）" : ""}
                                      </div>
                                    </>
                                  )}
                                </div>
                              </TooltipContent>
                            </Tooltip>
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                    {chain.length === 0 && (
                      <div className="flex h-8 items-center justify-center text-[10px] text-muted-foreground/35">
                        空
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </LayoutGroup>

      <div
        className={cn("flex min-h-9 items-center gap-2 rounded-lg border px-2.5 py-1.5", OP_STYLE[op.kind])}
      >
        <span className={cn("size-2 shrink-0 rounded-full", OP_DOT[op.kind])} />
        <span className="min-w-0 font-mono text-[11.5px] leading-snug break-words">{op.text}</span>
        {op.rehashed && (
          <Badge variant="violet" className="ml-auto shrink-0 text-[11px]">
            已 rehash
          </Badge>
        )}
      </div>
    </div>
  );
}

type HashTableCardProps<V> = {
  tableId: string;
  title: string;
  code: string;
  snapshot: VizSnapshot<V>;
  stats: HashStats;
  changes: VizChange[];
  op: VizOpInfo;
  description?: string;
  minBucketWidth?: number;
  className?: string;
};

/** 带卡片外壳的哈希表可视化：标题、元素数量 / Bucket 数量 / Load Factor、扩容时的 BorderBeam 光束 */
export function HashTableCard<V>({
  tableId,
  title,
  code,
  snapshot,
  stats,
  changes,
  op,
  description,
  minBucketWidth,
  className,
}: HashTableCardProps<V>) {
  return (
    <Card className={cn("gap-2.5 overflow-hidden py-3", op.rehashed && "border-violet-300/45", className)}>
      {op.rehashed && <BorderBeam key={`${tableId}-${snapshot.bucketCount}`} size={90} duration={5} />}
      <CardHeader className="gap-1 px-4">
        <CardTitle className="flex flex-wrap items-center gap-2 text-[15px]">
          {title}
          <code className="rounded-md border border-white/[0.06] bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] font-normal text-violet-200">
            {code}
          </code>
        </CardTitle>
        {description && <CardDescription className="text-xs">{description}</CardDescription>}
        <CardAction>
          <Badge variant={op.rehashed ? "violet" : "secondary"} className="font-mono text-[11px]">
            {op.rehashed ? "扩容 rehash" : `Bucket ${snapshot.bucketCount}`}
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 px-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-white/[0.025] px-2.5 py-1.5 font-mono text-[11.5px] text-muted-foreground">
          <span>
            元素数量 <b className="text-amber-100">{stats.entries}</b>
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span>
            Bucket 数量 <b className="text-amber-100">{stats.buckets}</b>
          </span>
          <span className="text-muted-foreground/40">·</span>
          <span>
            Load Factor{" "}
            <b className={cn(stats.load > LOAD_LIMIT ? "text-rose-300" : "text-emerald-300")}>
              {stats.load.toFixed(3)}
            </b>
          </span>
          <span className="ml-auto hidden text-[10.5px] text-muted-foreground/60 lg:inline">
            index = hash(key) % {stats.buckets}
          </span>
        </div>
        <HashVisualizer
          tableId={tableId}
          snapshot={snapshot}
          changes={changes}
          op={op}
          minBucketWidth={minBucketWidth}
        />
      </CardContent>
    </Card>
  );
}
