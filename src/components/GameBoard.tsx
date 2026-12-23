import { motion } from "motion/react";
import { H, W, type Tile, type TileKind } from "@/game/dungeon";
import { cn } from "@/lib/utils";

const TILE_CLASS: Record<TileKind, string> = {
  wall: "border border-white/[0.025] bg-[#14101e] text-violet-200/15",
  floor: "bg-[#0c0a13] text-amber-100/10",
  exit: "cell-exit-glow bg-emerald-400/15 font-bold text-emerald-300",
  treasure: "bg-amber-400/10 font-bold text-amber-300",
  key: "bg-cyan-400/10 font-bold text-cyan-300",
  trap: "bg-rose-500/10 font-bold text-rose-400",
  door: "bg-orange-500/15 font-bold text-orange-300",
  player: "bg-[#0c0a13] text-transparent",
};

type GameBoardProps = {
  tiles: Tile[];
  px: number;
  py: number;
  /** 每次踩陷阱自增，用来重放一次红色受击闪光 */
  hurtSeq: number;
};

/**
 * 29×13 地牢棋盘：
 * - 格子字形与配色来自 Game.tileAt（cells / items 两张手写 HashMap）
 * - 玩家 @ 是绝对定位的 motion.div，用 spring 在格子间平滑移动
 */
export function GameBoard({ tiles, px, py, hurtSeq }: GameBoardProps) {
  return (
    <div className="@container relative overflow-hidden rounded-xl border border-amber-200/15 bg-[#09070f] p-1 shadow-[inset_0_0_46px_rgba(0,0,0,0.65)]">
      <div className="relative aspect-[29/13] w-full select-none" role="img" aria-label="29 乘 13 地牢地图">
        <div
          className="grid h-full w-full"
          style={{
            gridTemplateColumns: `repeat(${W}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${H}, minmax(0, 1fr))`,
          }}
        >
          {tiles.map((tile, i) => (
            <div
              key={i}
              aria-hidden="true"
              className={cn(
                "flex items-center justify-center rounded-[3px] text-[clamp(8px,2.35cqw,20px)] leading-none",
                TILE_CLASS[tile.kind],
              )}
            >
              {tile.glyph}
            </div>
          ))}
        </div>

        {/* 玩家棋子：x / y 以自身格子尺寸为 100%，随 (px, py) 做 FLIP 式位移动画 */}
        <motion.div
          className="pointer-events-none absolute top-0 left-0 flex items-center justify-center"
          style={{ width: `${100 / W}%`, height: `${100 / H}%` }}
          initial={false}
          animate={{ x: `${px * 100}%`, y: `${py * 100}%` }}
          transition={{ type: "spring", stiffness: 520, damping: 36, mass: 0.6 }}
        >
          <span className="flex h-full w-full items-center justify-center rounded-[4px] bg-sky-400/20 text-[clamp(8px,2.35cqw,20px)] font-bold text-sky-200 shadow-[0_0_18px_rgba(56,189,248,0.75),inset_0_0_0_1px_rgba(125,211,252,0.65)]">
            @
          </span>
        </motion.div>
      </div>

      {/* 踩陷阱时的红色受击闪光（通过 key 重放） */}
      {hurtSeq > 0 && (
        <motion.div
          key={hurtSeq}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-rose-500/30"
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: "easeOut" }}
        />
      )}
    </div>
  );
}
