import type { CSSProperties } from "react";
import { motion, type Transition } from "motion/react";
import { cn } from "@/lib/utils";

type BorderBeamProps = {
  size?: number;
  duration?: number;
  delay?: number;
  colorFrom?: string;
  colorTo?: string;
  transition?: Transition;
  className?: string;
  style?: CSSProperties;
  reverse?: boolean;
  initialOffset?: number;
  borderWidth?: number;
};

type BeamStyle = CSSProperties & { "--color-from": string; "--color-to": string };

/**
 * Magic UI · BorderBeam（motion/react 的 offsetPath + offsetDistance 动画）
 * 沿着父元素圆角边框循环跑动的一段渐变光束。
 */
export function BorderBeam({
  className,
  size = 70,
  delay = 0,
  duration = 6,
  colorFrom = "#e9c46a",
  colorTo = "#a78bfa",
  transition,
  style,
  reverse = false,
  initialOffset = 0,
  borderWidth = 1.5,
}: BorderBeamProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 rounded-[inherit]", className)}
      style={{
        // 只保留标准 mask 属性：第二层（黑色）铺满 border-box，第一层（透明）铺满 padding-box，
        // intersect 之后只剩一圈边框，光束就在这圈边框里跑。
        // 注意不要混用 -webkit-mask-composite: xor（Chrome 会把它当成 exclude，导致遮罩失效露出整块方块）。
        border: `${borderWidth}px solid transparent`,
        maskClip: "padding-box, border-box",
        maskComposite: "intersect",
        maskImage: "linear-gradient(transparent, transparent), linear-gradient(#000, #000)",
        ...style,
      }}
    >
      <motion.div
        className="absolute aspect-square bg-gradient-to-l from-[var(--color-from)] via-[var(--color-to)] to-transparent"
        style={
          {
            width: size,
            offsetPath: `rect(0 auto auto 0 round ${size}px)`,
            "--color-from": colorFrom,
            "--color-to": colorTo,
          } as BeamStyle
        }
        initial={{ offsetDistance: `${initialOffset}%` }}
        animate={{
          offsetDistance: reverse
            ? [`${100 - initialOffset}%`, `${-initialOffset}%`]
            : [`${initialOffset}%`, `${100 + initialOffset}%`],
        }}
        transition={{ repeat: Infinity, ease: "linear", duration, delay: -delay, ...transition }}
      />
    </div>
  );
}
