import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartColumn, ChartLine, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LOAD_LIMIT, type HashStats } from "@/game/hashmap";
import type { LoadPoint } from "@/hooks/useDungeon";

type TooltipRow = {
  name?: string | number;
  value?: number | string | number[] | undefined;
  color?: string;
};

type ChartTooltipProps = {
  active?: boolean;
  payload?: ReadonlyArray<TooltipRow>;
  label?: string | number;
  labelPrefix?: string;
  formatValue?: (value: number) => string;
};

function ChartTooltip({ active, payload, label, labelPrefix = "", formatValue }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-border bg-popover/95 px-3 py-2 text-xs shadow-[0_16px_40px_-12px_rgba(0,0,0,0.9)]">
      <div className="mb-1 font-medium text-amber-100">
        {labelPrefix}
        {String(label ?? "")}
      </div>
      <div className="flex flex-col gap-1">
        {payload.map((row, i) => {
          const raw = Array.isArray(row.value) ? row.value[0] : row.value;
          const num = typeof raw === "number" ? raw : Number(raw ?? 0);
          return (
            <div key={i} className="flex items-center gap-2 text-muted-foreground">
              <span
                className="inline-block size-2 shrink-0 rounded-full"
                style={{ backgroundColor: row.color ?? "#e9c46a" }}
              />
              <span>{String(row.name ?? "")}</span>
              <span className="ml-auto pl-4 font-mono text-foreground">
                {formatValue ? formatValue(num) : String(raw ?? "")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const AXIS_TICK = { fill: "#a69dba", fontSize: 11 } as const;
const GRID_STROKE = "rgba(255,255,255,0.06)";
const AXIS_LINE = { stroke: "rgba(255,255,255,0.08)" } as const;

/** 折线图：每走一步记录 items / inventory 的 Load Factor，并画出 0.75 扩容阈值 */
export function LoadHistoryChart({ history }: { history: LoadPoint[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-amber-300" /> items 道具表
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-cyan-300" /> inventory 背包
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-4 border-t-2 border-dashed border-rose-400" /> 0.75 扩容阈值
        </span>
      </div>
      <div className="h-[210px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={history} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
            <CartesianGrid stroke={GRID_STROKE} vertical={false} />
            <XAxis
              dataKey="move"
              type="number"
              domain={["dataMin", "dataMax"]}
              allowDecimals={false}
              tickCount={7}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={AXIS_LINE}
              tickMargin={6}
            />
            <YAxis
              domain={[0, 0.8]}
              ticks={[0, 0.25, 0.5, 0.75]}
              tickFormatter={(v: number) => v.toFixed(2)}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: "rgba(233,196,106,0.3)", strokeDasharray: "3 3" }}
              content={<ChartTooltip labelPrefix="第 " formatValue={(v) => v.toFixed(3)} />}
            />
            <ReferenceLine
              y={LOAD_LIMIT}
              stroke="#fb7185"
              strokeDasharray="4 4"
              label={{ value: "阈值 0.75", position: "insideTopRight", fill: "#fda4af", fontSize: 11 }}
            />
            <Line
              type="monotone"
              dataKey="itemsLoad"
              name="items 道具表"
              stroke="#e9c46a"
              strokeWidth={2}
              dot={{ r: 2.5, fill: "#e9c46a", strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="inventoryLoad"
              name="inventory 背包"
              stroke="#67e8f9"
              strokeWidth={2}
              dot={{ r: 2.5, fill: "#67e8f9", strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** 柱状图：items 表各桶的链长；链长 ≥ 2 的桶表示发生过哈希冲突 */
export function BucketLoadChart({ buckets }: { buckets: Array<Array<[string, unknown]>> }) {
  const data = buckets.map((chain, i) => ({ bucket: i, count: chain.length }));
  return (
    <div className="h-[210px] w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="bucket"
            tickFormatter={(v: number) => `#${v}`}
            tick={{ fill: "#a69dba", fontSize: 10 }}
            tickLine={false}
            axisLine={AXIS_LINE}
            interval={0}
            tickMargin={6}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, "auto"]}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            content={<ChartTooltip labelPrefix="桶 " formatValue={(v) => `${v} 个元素`} />}
          />
          <Bar dataKey="count" name="链长" radius={[5, 5, 2, 2]} isAnimationActive={false}>
            {data.map((d) => (
              <Cell
                key={d.bucket}
                fill={d.count === 0 ? "rgba(255,255,255,0.08)" : d.count >= 2 ? "#f472b6" : "#e9c46a"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

type StatRowProps = { name: string; hint: string; stats: HashStats };
function StatRow({ name, hint, stats }: StatRowProps) {
  return (
    <div className="grid grid-cols-[minmax(150px,1.4fr)_repeat(6,minmax(64px,1fr))] items-center gap-2 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2.5 text-xs">
      <div className="min-w-0">
        <div className="font-mono text-[13px] text-amber-100">{name}</div>
        <div className="text-[11px] text-muted-foreground">{hint}</div>
      </div>
      <span className="text-center font-mono text-[13px] text-foreground">{stats.entries}</span>
      <span className="text-center font-mono text-[13px] text-foreground">{stats.buckets}</span>
      <span
        className={
          stats.load > LOAD_LIMIT
            ? "text-center font-mono text-[13px] text-rose-300"
            : "text-center font-mono text-[13px] text-emerald-300"
        }
      >
        {stats.load.toFixed(3)}
      </span>
      <span className="text-center font-mono text-[13px] text-foreground">{stats.rehashes}</span>
      <span className="text-center font-mono text-[13px] text-foreground">{stats.collisions}</span>
      <span className="text-center font-mono text-[13px] text-foreground">
        {stats.avgProbe.toFixed(2)} / {stats.maxProbe}
      </span>
    </div>
  );
}

type ChartsPanelProps = {
  history: LoadPoint[];
  itemsBuckets: Array<Array<[string, unknown]>>;
  cellsStats: HashStats;
  itemsStats: HashStats;
  inventoryStats: HashStats;
};

/** Recharts 统计面板：Load Factor 历史曲线 + items 桶负载分布 + 三张表的统计对照 */
export function ChartsPanel({
  history,
  itemsBuckets,
  cellsStats,
  itemsStats,
  inventoryStats,
}: ChartsPanelProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ChartLine className="size-4 text-amber-300" />
              Load Factor 随步数变化
            </CardTitle>
            <CardDescription>
              每走一步记录一张表的 元素数量 ÷ Bucket 数量；虚线是 0.75 扩容阈值。items 随着拾取道具逐渐下降。
            </CardDescription>
            <CardAction>
              <Badge variant="secondary" className="font-mono">
                0.000 – 0.800
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <LoadHistoryChart history={history} />
          </CardContent>
        </Card>

        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ChartColumn className="size-4 text-violet-300" />
              道具表桶负载分布
            </CardTitle>
            <CardDescription>
              items 表（Bucket 数量 11）每个桶的链长；链长 ≥ 2 的粉色柱子表示发生过哈希冲突。
            </CardDescription>
            <CardAction>
              <Badge variant="violet" className="font-mono">
                {itemsBuckets.length} 个桶
              </Badge>
            </CardAction>
          </CardHeader>
          <CardContent>
            <BucketLoadChart buckets={itemsBuckets} />
          </CardContent>
        </Card>
      </div>

      <Card className="gap-3">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="size-4 text-sky-300" />
            三张手写 HashMap 对照
          </CardTitle>
          <CardDescription>
            全部游戏数据（cells / items / inventory）都由同一个 HashMap 类驱动，界面上的统计直接来自
            HashStats。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <div className="hidden grid-cols-[minmax(150px,1.4fr)_repeat(6,minmax(64px,1fr))] gap-2 px-3 text-[11px] text-muted-foreground sm:grid">
            <span>表</span>
            <span className="text-center">元素数量</span>
            <span className="text-center">Bucket 数量</span>
            <span className="text-center">Load Factor</span>
            <span className="text-center">扩容次数</span>
            <span className="text-center">冲突次数</span>
            <span className="text-center">平均 / 最大探测</span>
          </div>
          <div className="thin-scroll overflow-x-auto">
            <div className="flex min-w-[660px] flex-col gap-2">
              <StatRow name="cells" hint='地图格子，键为 "x,y"' stats={cellsStats} />
              <StatRow name="items" hint='地图上的道具，键为 "x,y"' stats={itemsStats} />
              <StatRow name="inventory" hint="背包计数：keys / treasures" stats={inventoryStats} />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
