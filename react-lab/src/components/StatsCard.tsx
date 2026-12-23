import { motion } from "motion/react";
import { Database, Hash } from "lucide-react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LOAD_LIMIT } from "@/game/hashmap";
import type { DungeonView } from "@/hooks/useDungeon";
import { cn } from "@/lib/utils";

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-1 rounded-lg border border-white/[0.04] bg-white/[0.02] px-2 py-1.5">
      <span className="text-[11px] whitespace-nowrap text-muted-foreground">{label}</span>
      <span className="font-mono text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

/** cells 表紧凑统计条：元素数量 / Bucket 数量 / Load Factor + 扩容、冲突、探测 */
export function StatsCard({ view }: { view: DungeonView }) {
  const st = view.cellsStats;
  const ratio = Math.min(1, st.load / LOAD_LIMIT);
  const hot = ratio >= 0.7;

  return (
    <Card className="gap-2 py-2.5">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-2 text-[15px]">
          <Database className="size-4 text-violet-300" />
          cells 表统计
          <span className="text-[11px] font-normal text-muted-foreground">
            地图 377 格，键为 "x,y"，0.75 阈值自动扩桶
          </span>
        </CardTitle>
        <CardAction>
          <Badge variant="violet" className="gap-1 text-[11px]">
            <Hash /> 手写 HashMap
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-2 px-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-lg border border-white/[0.05] bg-white/[0.025] px-2.5 py-1.5">
            <div className="text-[11px] text-muted-foreground">元素数量</div>
            <div className="font-mono text-xl leading-tight font-semibold text-amber-200">
              <NumberTicker value={st.entries} />
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.05] bg-white/[0.025] px-2.5 py-1.5">
            <div className="text-[11px] text-muted-foreground">Bucket 数量</div>
            <div className="font-mono text-xl leading-tight font-semibold text-violet-200">
              <NumberTicker value={st.buckets} />
            </div>
          </div>
          <div className="rounded-lg border border-white/[0.05] bg-white/[0.025] px-2.5 py-1.5">
            <div className="text-[11px] text-muted-foreground">Load Factor</div>
            <div
              className={cn(
                "font-mono text-xl leading-tight font-semibold",
                hot ? "text-rose-300" : "text-emerald-300",
              )}
            >
              <NumberTicker value={st.load} decimalPlaces={3} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]"
            role="progressbar"
            aria-label="cells 表 Load Factor"
            aria-valuemin={0}
            aria-valuemax={LOAD_LIMIT}
            aria-valuenow={Number(st.load.toFixed(3))}
          >
            <motion.div
              className={cn(
                "h-full rounded-full",
                hot
                  ? "bg-gradient-to-r from-amber-300 via-orange-400 to-rose-400"
                  : "bg-gradient-to-r from-amber-200 to-amber-400",
              )}
              initial={false}
              animate={{ width: `${(ratio * 100).toFixed(1)}%` }}
              transition={{ type: "spring", stiffness: 140, damping: 22 }}
            />
          </div>
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
            {st.load.toFixed(3)} / 0.75（{Math.round(ratio * 100)}%）
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          <MiniStat label="扩容次数" value={String(st.rehashes)} />
          <MiniStat label="冲突次数" value={String(st.collisions)} />
          <MiniStat label="平均探测" value={st.avgProbe.toFixed(2)} />
          <MiniStat label="最大探测" value={String(st.maxProbe)} />
        </div>

      </CardContent>
    </Card>
  );
}
