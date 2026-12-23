import { useId, useMemo } from "react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

type AnimatedGridPatternProps = {
  width?: number;
  height?: number;
  numSquares?: number;
  maxOpacity?: number;
  duration?: number;
  className?: string;
};

/** 纯函数“伪随机”，避免在渲染期调用 Math.random 触发 React Compiler 的 purity 规则 */
function pseudo(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Magic UI · AnimatedGridPattern 的轻量实现：
 * 一层 SVG 网格 + 若干随机闪烁的方格（位置/时序由确定性伪随机生成）。
 */
export function AnimatedGridPattern({
  width = 44,
  height = 44,
  numSquares = 26,
  maxOpacity = 0.5,
  duration = 5,
  className,
}: AnimatedGridPatternProps) {
  const patternId = useId().replace(/:/g, "");
  const squares = useMemo(
    () =>
      Array.from({ length: numSquares }, (_, i) => ({
        id: i,
        left: `${(pseudo(i * 1.37 + 0.11) * 100).toFixed(2)}%`,
        top: `${(pseudo(i * 2.11 + 5.7) * 100).toFixed(2)}%`,
        delay: pseudo(i * 3.3 + 1.7) * duration,
        life: duration * (0.65 + pseudo(i * 4.9 + 2.3) * 0.7),
      })),
    [numSquares, duration],
  );

  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <svg className="absolute inset-0 h-full w-full text-amber-200/10">
        <defs>
          <pattern id={patternId} width={width} height={height} patternUnits="userSpaceOnUse" x={-1} y={-1}>
            <path d={`M.5 ${height}V.5H${width}`} fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>
      {squares.map((sq) => (
        <motion.div
          key={sq.id}
          className="absolute rounded-[3px] border border-amber-200/25 bg-amber-200/[0.05]"
          style={{ width: width - 4, height: height - 4, left: sq.left, top: sq.top }}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, maxOpacity * 0.45, 0] }}
          transition={{ repeat: Infinity, duration: sq.life, delay: -sq.delay, ease: "easeInOut" }}
        />
      ))}
    </div>
  );
}
