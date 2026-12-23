import {
  PLAYER_HP,
  TRAP_DAMAGE,
  TREASURE_COUNT,
  MOVES,
  cellKey,
  generate,
  type Cell,
  type GameEvent,
  type Item,
  type StepResult,
  type Tile,
} from "./dungeon";
import { HashMap } from "./hashmap";

export type GameStatus = "playing" | "won" | "lost";

/** 一局游戏：cells / items / inventory 全部存在手写 HashMap 中 */
export class Game {
  inventory = new HashMap<string, number>(5);
  won = false;
  lost = false;
  hp = PLAYER_HP;
  steps = 0;
  seed: number;
  cells: HashMap<string, Cell>;
  items: HashMap<string, Item>;
  px: number;
  py: number;

  constructor(seed: number) {
    this.seed = seed;
    const d = generate(seed);
    this.cells = d.cells;
    this.items = d.items;
    this.px = d.sx;
    this.py = d.sy;
    this.inventory.set("keys", 0);
    this.inventory.set("treasures", 0);
  }

  over(): boolean {
    return this.won || this.lost;
  }

  status(): GameStatus {
    return this.won ? "won" : this.lost ? "lost" : "playing";
  }

  result(): string {
    if (this.won) return `胜利! 带着 ${this.inventory.get("treasures") ?? 0} 件宝物逃出地牢`;
    return this.lost ? "失败! 你倒在了陷阱中" : "未结束";
  }

  private add(key: string, delta: number): number {
    const next = (this.inventory.get(key) ?? 0) + delta;
    this.inventory.set(key, next);
    return next;
  }

  step(dir: string): StepResult {
    const events: GameEvent[] = [];
    if (this.over()) return { moved: false, events, damaged: false };
    const delta = MOVES.get(dir);
    if (!delta) {
      events.push({ text: `未知指令: ${dir}`, kind: "info" });
      return { moved: false, events, damaged: false };
    }
    const nx = this.px + delta[0];
    const ny = this.py + delta[1];
    const key = cellKey(nx, ny);
    const cell = this.cells.get(key);
    if (!cell || cell.wall) {
      events.push({ text: "撞墙了，无法前进", kind: "info" });
      return { moved: false, events, damaged: false };
    }
    if (cell.door) {
      const keys = this.inventory.get("keys") ?? 0;
      if (keys === 0) {
        events.push({ text: "锁门挡路，需要先找到钥匙 K", kind: "door" });
        return { moved: false, events, damaged: false };
      }
      cell.door = false;
      this.inventory.set("keys", keys - 1);
      events.push({ text: "用掉 1 把钥匙打开了锁门", kind: "door" });
    }
    this.px = nx;
    this.py = ny;
    this.steps++;
    let damaged = false;
    const item = this.items.get(key);
    if (item) {
      this.items.delete(key);
      if (item === "treasure") {
        events.push({ text: `拾取宝物! 现有宝物 ${this.add("treasures", 1)} 件`, kind: "good" });
      } else if (item === "key") {
        events.push({ text: `拾取钥匙! 现有钥匙 ${this.add("keys", 1)} 把`, kind: "good" });
      } else {
        this.hp = Math.max(0, this.hp - TRAP_DAMAGE);
        damaged = true;
        events.push({ text: `踩中陷阱! HP -${TRAP_DAMAGE} (剩余 ${this.hp})`, kind: "bad" });
      }
    }
    if (this.hp === 0) {
      this.lost = true;
      events.push({ text: "你倒在了陷阱里…… 游戏失败", kind: "lose" });
      return { moved: true, events, damaged };
    }
    if (cell.exit) {
      const treasures = this.inventory.get("treasures") ?? 0;
      if (treasures >= 1) {
        this.won = true;
        events.push({ text: `带着 ${treasures} 件宝物抵达出口，寻宝成功!`, kind: "win" });
      } else {
        events.push({ text: "已到出口，但至少要带 1 件宝物才能离开", kind: "info" });
      }
    }
    return { moved: true, events, damaged };
  }

  tileAt(x: number, y: number): Tile {
    if (x === this.px && y === this.py) return { glyph: "@", kind: "player" };
    const key = cellKey(x, y);
    const cell = this.cells.get(key);
    const item = this.items.get(key);
    if (!cell || cell.wall) return { glyph: "#", kind: "wall" };
    if (item === "treasure") return { glyph: "T", kind: "treasure" };
    if (item === "key") return { glyph: "K", kind: "key" };
    if (item === "trap") return { glyph: "^", kind: "trap" };
    if (cell.door) return { glyph: "D", kind: "door" };
    if (cell.exit) return { glyph: "E", kind: "exit" };
    return { glyph: ".", kind: "floor" };
  }

  hud(): string {
    return `HP ${this.hp}/${PLAYER_HP} | 钥匙 ${this.inventory.get("keys") ?? 0} | 宝物 ${this.inventory.get("treasures") ?? 0}/${TREASURE_COUNT} | 步数 ${this.steps}`;
  }
}
