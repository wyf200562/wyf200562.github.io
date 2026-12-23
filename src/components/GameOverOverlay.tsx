import type { ReactNode } from "react";
import { motion } from "motion/react";
import { RotateCcw, Sparkles, Skull, Trophy } from "lucide-react";
import { BorderBeam } from "@/components/magicui/border-beam";
import { Button } from "@/components/ui/button";
import { PLAYER_HP, TREASURE_COUNT } from "@/game/dungeon";
import type { GameRecord } from "@/game/record";
import type { DungeonView } from "@/hooks/useDungeon";
import { cn } from "@/lib/utils";

function OverlayStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-1 rounded-xl border border-white/[0.06] bg-white/[0.03] px-2 py-2.5">
      <span className="text-[11px] text-muted-foreground">{label}</span>
      <span className="font-mono text-lg font-semibold text-amber-50">{value}</span>
    </div>
  );
}

type GameOverOverlayProps = {
  view: DungeonView;
  record: GameRecord;
  onAgain: () => void;
  onReplay: () => void;
};

/** 胜负结算弹层：AnimatePresence 负责进出场，Magic UI BorderBeam 给卡片描边加一道流光 */
export function GameOverOverlay({ view, record, onAgain, onReplay }: GameOverOverlayProps) {
  const won = view.status === "won";
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="overlay-title"
        className={cn(
          "relative w-full max-w-md overflow-hidden rounded-3xl border bg-card p-6 shadow-[0_40px_120px_-30px_rgba(0,0,0,1)] sm:p-7",
          won ? "border-emerald-300/35" : "border-rose-400/35",
        )}
        initial={{ scale: 0.86, y: 28, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ scale: 0.92, y: 16, opacity: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
      >
        <BorderBeam
          size={110}
          duration={5}
          colorFrom={won ? "#34d399" : "#fb7185"}
          colorTo={won ? "#e9c46a" : "#a78bfa"}
        />

        <div className="flex flex-col items-center text-center">
          <motion.div
            className={cn(
              "flex size-16 items-center justify-center rounded-2xl border text-3xl",
              won
                ? "border-emerald-300/40 bg-emerald-400/10 text-emerald-300 shadow-[0_0_36px_-8px_rgba(52,211,153,0.8)]"
                : "border-rose-400/40 bg-rose-400/10 text-rose-300 shadow-[0_0_36px_-8px_rgba(251,113,133,0.8)]",
            )}
            initial={{ rotate: -18, scale: 0.5 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.08 }}
          >
            {won ? <Sparkles className="size-8" /> : <Skull className="size-8" />}
          </motion.div>

          <h2 id="overlay-title" className="mt-4 font-serif text-2xl font-bold tracking-wide text-amber-50">
            {won ? "寻宝成功！" : "倒在了陷阱中"}
          </h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            {won
              ? `带着 ${view.treasures} 件宝物逃出了地牢，共走了 ${view.steps} 步。`
              : "HP 归零，下次记得绕开陷阱 ^ 再试一次。"}
          </p>

          <div className="mt-5 grid w-full grid-cols-4 gap-2">
            <OverlayStat label="宝物" value={`${view.treasures}/${TREASURE_COUNT}`} />
            <OverlayStat label="步数" value={view.steps} />
            <OverlayStat label="剩余 HP" value={`${view.hp}/${PLAYER_HP}`} />
            <OverlayStat label="种子" value={<span className="text-[13px]">{view.seed}</span>} />
          </div>

          <div className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2 text-[13px] text-amber-100/85">
            <Trophy className="size-4 text-amber-300" />
            累计战绩：胜 <span className="font-mono font-semibold text-amber-100">{record.wins}</span> · 负{" "}
            <span className="font-mono font-semibold text-amber-100">{record.losses}</span>
          </div>

          <div className="mt-5 flex w-full flex-wrap justify-center gap-2.5">
            <Button size="lg" onClick={onAgain} className="min-w-32 flex-1">
              再来一局
            </Button>
            <Button size="lg" variant="outline" onClick={onReplay} className="min-w-32 flex-1">
              <RotateCcw /> 重玩本局
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
