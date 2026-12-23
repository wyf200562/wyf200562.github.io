import { lazy, Suspense } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import {
  ChartColumn,
  Dices,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Swords,
  Table2,
  Trophy,
  WandSparkles,
} from "lucide-react";
import { GameBoard } from "@/components/GameBoard";
import { GameLog } from "@/components/GameLog";
import { GameOverOverlay } from "@/components/GameOverOverlay";
import { HashTableCard } from "@/components/HashVisualizer";
import { HudCard } from "@/components/HudCard";
import { StatsCard } from "@/components/StatsCard";
import { AnimatedGridPattern } from "@/components/magicui/animated-grid-pattern";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useDungeon, type DungeonView } from "@/hooks/useDungeon";
import { cn } from "@/lib/utils";

// 沙盒与 Recharts 图表按需加载：首屏只保留游戏本体 + 实时哈希表
const ChartsPanel = lazy(() => import("@/components/Charts").then((m) => ({ default: m.ChartsPanel })));
const Sandbox = lazy(() => import("@/components/Sandbox").then((m) => ({ default: m.Sandbox })));

function TabLoading({ label }: { label: string }) {
  return (
    <div className="flex h-56 items-center justify-center rounded-2xl border border-border/70 bg-card/60 text-sm text-muted-foreground">
      正在加载{label}…
    </div>
  );
}

type DungeonActions = ReturnType<typeof useDungeon>["actions"];

const LEGEND = [
  { glyph: "@", label: "玩家", className: "border-sky-300/40 bg-sky-400/15 text-sky-200" },
  { glyph: "#", label: "墙", className: "border-white/10 bg-[#14101e] text-violet-200/50" },
  { glyph: ".", label: "地板", className: "border-white/5 bg-[#0c0a13] text-amber-100/40" },
  { glyph: "E", label: "出口", className: "border-emerald-300/40 bg-emerald-400/15 text-emerald-300" },
  { glyph: "T", label: "宝物", className: "border-amber-300/40 bg-amber-400/10 text-amber-300" },
  { glyph: "K", label: "钥匙", className: "border-cyan-300/40 bg-cyan-400/10 text-cyan-300" },
  { glyph: "D", label: "锁门", className: "border-orange-300/40 bg-orange-500/15 text-orange-300" },
  { glyph: "^", label: "陷阱", className: "border-rose-400/40 bg-rose-500/10 text-rose-400" },
] as const;

type PadButtonProps = {
  dir: "w" | "a" | "s" | "d";
  arrow: string;
  label: string;
  onMove: (dir: string) => void;
  className?: string;
};

function PadButton({ dir, arrow, label, onMove, className }: PadButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onMove(dir)}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-9 flex-col items-center justify-center rounded-lg border border-border bg-card/70 leading-none transition-all outline-none hover:border-primary/50 hover:bg-accent hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-95",
        className,
      )}
    >
      <span className="text-base font-semibold">{arrow}</span>
      <span className="mt-0.5 font-mono text-[9px] text-muted-foreground">{dir.toUpperCase()}</span>
    </button>
  );
}

type BoardCardProps = {
  view: DungeonView;
  hurtSeq: number;
  demoRunning: boolean;
  actions: DungeonActions;
};

function BoardCard({ view, hurtSeq, demoRunning, actions }: BoardCardProps) {
  return (
    <Card className="gap-3 py-3.5">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Swords className="size-4 text-amber-300" />
          地牢棋盘
        </CardTitle>
        <CardAction>
          <Badge variant="outline" className="hidden font-mono text-[11px] sm:inline-flex">
            29 × 13
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent className="flex flex-col gap-2.5 px-4">
        <GameBoard tiles={view.tiles} px={view.px} py={view.py} hurtSeq={hurtSeq} />

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground"
          aria-label="图例"
        >
          {LEGEND.map((item) => (
            <span key={item.glyph} className="inline-flex items-center gap-1">
              <span
                className={cn(
                  "inline-flex size-5 items-center justify-center rounded border text-[10.5px] font-bold",
                  item.className,
                )}
              >
                {item.glyph}
              </span>
              {item.label}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
          <div className="flex items-center gap-3">
            <div className="grid grid-cols-3 grid-rows-2 gap-1" role="group" aria-label="方向控制（WASD）">
              <PadButton
                dir="w"
                arrow="↑"
                label="向上移动 (W 或 ↑)"
                onMove={actions.move}
                className="col-start-2 row-start-1"
              />
              <PadButton
                dir="a"
                arrow="←"
                label="向左移动 (A 或 ←)"
                onMove={actions.move}
                className="col-start-1 row-start-2"
              />
              <PadButton
                dir="s"
                arrow="↓"
                label="向下移动 (S 或 ↓)"
                onMove={actions.move}
                className="col-start-2 row-start-2"
              />
              <PadButton
                dir="d"
                arrow="→"
                label="向右移动 (D 或 →)"
                onMove={actions.move}
                className="col-start-3 row-start-2"
              />
            </div>
            <span className="hidden max-w-[190px] text-[11.5px] leading-snug text-muted-foreground sm:block">
              WASD / 方向键移动
              <br />
              拿钥匙 K 开门 D，带宝物到出口 E
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" onClick={actions.newGame}>
              <RefreshCw /> 新游戏
            </Button>
            <Button size="sm" variant="outline" onClick={actions.replay}>
              <RotateCcw /> 重玩本局
            </Button>
            <Button
              size="sm"
              variant={demoRunning ? "secondary" : "outline"}
              onClick={actions.toggleDemo}
              className={cn(demoRunning && "border-amber-300/40 text-amber-200")}
            >
              {demoRunning ? (
                <>
                  <Square className="fill-current" /> 停止演示
                </>
              ) : (
                <>
                  <Play className="fill-current" /> 自动演示
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Header({ view, record }: { view: DungeonView; record: { wins: number; losses: number } }) {
  return (
    <header className="relative mb-3 overflow-hidden rounded-2xl border border-border/70 bg-card/60 px-4 py-2.5 backdrop-blur-xl">
      <AnimatedGridPattern
        className="opacity-70 [mask-image:radial-gradient(460px_circle_at_14%_40%,white,transparent)]"
        numSquares={18}
      />
      <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 via-amber-300 to-amber-600 font-serif text-xl font-bold text-[#241a09] shadow-[0_8px_28px_-6px_rgba(233,196,106,0.6)] ring-1 ring-amber-100/70">
            @
          </div>
          <h1 className="font-serif text-[21px] leading-tight font-bold tracking-wide text-amber-50 md:text-[24px]">
            地牢寻宝 <span className="text-primary">·</span>{" "}
            <span className="text-primary">Hash Dungeon</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="h-7 gap-1.5 rounded-full bg-card/70 px-2.5 text-xs">
            <Dices className="text-primary" /> 种子
            <span className="font-mono text-amber-100">{view.seed}</span>
          </Badge>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge
                variant="outline"
                className="h-7 cursor-help gap-1.5 rounded-full bg-card/70 px-2.5 text-xs"
              >
                <Trophy className="text-primary" /> 战绩
                <span className="font-mono text-amber-100">
                  胜 {record.wins} · 负 {record.losses}
                </span>
              </Badge>
            </TooltipTrigger>
            <TooltipContent>战绩保存在浏览器 localStorage，刷新页面不会清零。</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
}

function LiveViz({ view }: { view: DungeonView }) {
  const itemChanges = view.changes.filter((c) => c.table === "items");
  const inventoryChanges = view.changes.filter((c) => c.table === "inventory");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <h2 className="flex items-center gap-1.5 font-serif text-[15px] font-semibold text-amber-50">
          <Table2 className="size-4 text-amber-300" />
          实时哈希表
          <span className="font-sans text-[11.5px] font-normal text-muted-foreground">
            游戏正在使用的 items / inventory
          </span>
        </h2>
        <span className="hidden text-[11px] text-muted-foreground/70 lg:inline">
          悬停节点看 hash → 取模 → 探测
        </span>
      </div>

      <HashTableCard
        tableId="items"
        title="道具表"
        code="items"
        snapshot={view.items}
        stats={view.itemsStats}
        changes={itemChanges}
        op={view.opItems}
        minBucketWidth={36}
      />
      <HashTableCard
        tableId="inventory"
        title="背包"
        code="inventory"
        snapshot={view.inventory}
        stats={view.inventoryStats}
        changes={inventoryChanges}
        op={view.opInventory}
        minBucketWidth={48}
      />
    </div>
  );
}

export default function App() {
  const { view, record, hurtSeq, demoRunning, actions } = useDungeon();

  return (
    // reducedMotion="user"：系统开启「减弱动态效果」时，Motion 自动跳过位移 / 缩放 / layout 动画
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <div className="relative min-h-screen overflow-x-hidden">
          <div className="relative z-10 mx-auto w-full max-w-[1480px] px-4 py-4 md:px-6">
            <Header view={view} record={record} />

            <main className="grid gap-4 xl:grid-cols-2">
              <section className="flex min-w-0 flex-col gap-4" aria-label="游戏区">
                <BoardCard view={view} hurtSeq={hurtSeq} demoRunning={demoRunning} actions={actions} />
                <GameLog log={view.log} />
              </section>

              <aside className="flex min-w-0 flex-col gap-2.5" aria-label="状态与实时哈希表">
                <HudCard view={view} />
                <LiveViz view={view} />
                <StatsCard view={view} />
              </aside>
            </main>

            <section className="mt-4" aria-label="HashMap 扩展实验">
              <Tabs defaultValue="sandbox" className="gap-3">
                <TabsList>
                  <TabsTrigger value="sandbox">
                    <WandSparkles /> 沙盒实验
                  </TabsTrigger>
                  <TabsTrigger value="charts">
                    <ChartColumn /> 统计图表
                  </TabsTrigger>
                </TabsList>

                {/* forceMount + 隐藏：切走再切回来时沙盒表的数据和操作轨迹不会丢 */}
                <TabsContent value="sandbox" forceMount className="data-[state=inactive]:hidden">
                  <Suspense fallback={<TabLoading label="沙盒实验" />}>
                    <Sandbox />
                  </Suspense>
                </TabsContent>

                <TabsContent value="charts">
                  <Suspense fallback={<TabLoading label=" Recharts 图表" />}>
                    <ChartsPanel
                      history={view.history}
                      itemsBuckets={view.items.buckets}
                      cellsStats={view.cellsStats}
                      itemsStats={view.itemsStats}
                      inventoryStats={view.inventoryStats}
                    />
                  </Suspense>
                </TabsContent>
              </Tabs>
            </section>

            <footer className="mt-5 text-center text-[11px] text-muted-foreground/60">
              游戏逻辑与手写 HashMap 移植自 <code className="font-mono">web/main.ts</code> · 战绩仅保存在浏览器本地
            </footer>
          </div>

          <AnimatePresence>
            {view.status !== "playing" && (
              <GameOverOverlay
                key={`${view.seed}-${view.status}-${view.steps}`}
                view={view}
                record={record}
                onAgain={actions.newGame}
                onReplay={actions.replay}
              />
            )}
          </AnimatePresence>
        </div>
      </TooltipProvider>
    </MotionConfig>
  );
}
