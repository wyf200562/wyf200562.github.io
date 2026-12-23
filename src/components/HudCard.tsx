import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Compass, Gem, Heart, KeyRound, Footprints, Skull, Sparkles } from "lucide-react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PLAYER_HP, TREASURE_COUNT } from "@/game/dungeon";
import type { GameStatus } from "@/game/game";
import type { DungeonView } from "@/hooks/useDungeon";
import { cn } from "@/lib/utils";

function StatusBadge({ status }: { status: GameStatus }) {
  if (status === "won") {
    return (
      <Badge variant="success" className="px-2 py-0.5 text-[11.5px]">
        <Sparkles /> 寻宝成功
      </Badge>
    );
  }
  if (status === "lost") {
    return (
      <Badge variant="danger" className="px-2 py-0.5 text-[11.5px]">
        <Skull /> 倒下了
      </Badge>
    );
  }
  return (
    <Badge variant="info" className="px-2 py-0.5 text-[11.5px]">
      <Compass /> 探索中
    </Badge>
  );
}

type InlineStatProps = {
  label: string;
  icon: ReactNode;
  iconClass: string;
  children: ReactNode;
};

function InlineStat({ label, icon, iconClass, children }: InlineStatProps) {
  return (
    <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <span className={cn("[&_svg]:size-3.5", iconClass)}>{icon}</span>
        {label}
      </span>
      <span className="inline-flex items-baseline gap-0.5 font-mono text-base leading-none font-semibold">
        {children}
      </span>
    </span>
  );
}

/** 角色状态条：HP 红心 + 钥匙 / 宝物 / 步数（Magic UI NumberTicker 滚动数字），单行紧凑排列 */
export function HudCard({ view }: { view: DungeonView }) {
  return (
    <Card className="py-2">
      <CardContent className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-amber-50">
            <Heart className="size-3.5 fill-rose-400/80 text-rose-400" />
            角色状态
          </span>
          <StatusBadge status={view.status} />
        </div>

        <div
          className="flex items-center gap-1"
          aria-label={`生命值 ${view.hp} / ${PLAYER_HP}`}
        >
          {Array.from({ length: PLAYER_HP }, (_, i) => (
            <motion.span
              key={i}
              className="inline-flex"
              animate={{ scale: i < view.hp ? 1 : 0.82 }}
              transition={{ type: "spring", stiffness: 480, damping: 20 }}
            >
              <Heart
                className={cn(
                  "size-[18px] transition-colors",
                  i < view.hp
                    ? "fill-rose-400 text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.75)]"
                    : "fill-transparent text-white/15",
                )}
              />
            </motion.span>
          ))}
          <span className="ml-1 font-mono text-xs text-muted-foreground">
            <span className="text-base font-semibold text-rose-200">{view.hp}</span> / {PLAYER_HP}
          </span>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-x-3.5 gap-y-1">
          <InlineStat label="钥匙" icon={<KeyRound />} iconClass="text-cyan-300">
            <NumberTicker value={view.keys} className="text-cyan-300" />
          </InlineStat>
          <InlineStat label="宝物" icon={<Gem />} iconClass="text-amber-300">
            <NumberTicker value={view.treasures} className="text-amber-300" />
            <span className="text-xs font-normal text-muted-foreground">/{TREASURE_COUNT}</span>
          </InlineStat>
          <InlineStat label="步数" icon={<Footprints />} iconClass="text-violet-300">
            <NumberTicker value={view.steps} className="text-violet-200" />
          </InlineStat>
        </div>
      </CardContent>
    </Card>
  );
}
