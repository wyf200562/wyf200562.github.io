import { AnimatePresence, motion } from "motion/react";
import { ScrollText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { LogKind } from "@/game/dungeon";
import type { LogItem } from "@/hooks/useDungeon";
import { cn } from "@/lib/utils";

const KIND_TEXT: Record<LogKind, string> = {
  info: "text-foreground/75",
  good: "text-emerald-300",
  bad: "text-rose-300",
  door: "text-orange-300",
  win: "font-medium text-emerald-200",
  lose: "font-medium text-rose-200",
};

const KIND_DOT: Record<LogKind, string> = {
  info: "bg-muted-foreground/50",
  good: "bg-emerald-400",
  bad: "bg-rose-400",
  door: "bg-orange-400",
  win: "bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.9)]",
  lose: "bg-rose-300 shadow-[0_0_8px_rgba(251,113,133,0.9)]",
};

/** 冒险日志：新事件从顶部滑入（Motion layout + AnimatePresence），最多保留 MAX_LOG 条 */
export function GameLog({ log }: { log: LogItem[] }) {
  return (
    <Card className="gap-2 py-3">
      <CardHeader className="px-4">
        <CardTitle className="flex items-center gap-2 text-sm">
          <ScrollText className="size-3.5 text-amber-300" />
          冒险日志
        </CardTitle>
        <CardAction>
          <Badge variant="outline" className="font-mono text-[11px]">
            {log.length} 条
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="px-4">
        <div
          className="thin-scroll flex max-h-[98px] flex-col gap-0.5 overflow-y-auto pr-1"
          aria-live="polite"
        >
          <AnimatePresence initial={false}>
            {log.map((entry) => (
              <motion.div
                key={entry.id}
                layout
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="flex items-start gap-2 rounded-md px-1.5 py-0.5 text-[12.5px] leading-relaxed"
              >
                <span className={cn("mt-[7px] size-1.5 shrink-0 rounded-full", KIND_DOT[entry.kind])} />
                <span className="w-7 shrink-0 text-right font-mono text-[10px] text-muted-foreground/60">
                  {entry.turn > 0 ? `#${entry.turn}` : "序"}
                </span>
                <span className={cn("min-w-0", KIND_TEXT[entry.kind])}>{entry.text}</span>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </CardContent>
    </Card>
  );
}
