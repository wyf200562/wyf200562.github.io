/**
 * 地牢生成与静态数据（从 web/main.ts 移植，规则与 CLI 一致）
 * 地图字符：@玩家 #墙 .地板 E出口 T宝物 K钥匙 D锁门 ^陷阱
 */
import { HashMap } from "./hashmap";
import { makeRng, shuffle } from "./rng";

export const W = 29;
export const H = 13;
export const DEFAULT_SEED = 20261217;
export const PLAYER_HP = 6;
export const TRAP_DAMAGE = 2;
export const TREASURE_COUNT = 3;
export const KEY_COUNT = 1;
export const TRAP_COUNT = 3;
/** 种子 20261217 的通关路线 */
export const DEMO_SCRIPT = "sdsdddddsddwddddddddddsssssaaaaaaaasaaaaaaaawaa";
export const DEMO_INTERVAL = 180;
export const MAX_LOG = 24;

export type Cell = { wall: boolean; exit: boolean; door: boolean; room: boolean };
export type Item = "treasure" | "key" | "trap";
export type Room = { x: number; y: number; w: number; h: number };
export type LogKind = "info" | "good" | "bad" | "door" | "win" | "lose";
export type GameEvent = { text: string; kind: LogKind };
export type StepResult = { moved: boolean; events: GameEvent[]; damaged: boolean };
export type LogEntry = { turn: number; text: string; kind: LogKind };
export type TileKind = "wall" | "floor" | "exit" | "treasure" | "key" | "trap" | "door" | "player";
export type Tile = { glyph: string; kind: TileKind };

const STEPS: Array<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const ROOM_ORDER: Array<[number, number]> = [
  [0, 0],
  [1, 0],
  [2, 0],
  [2, 1],
  [1, 1],
  [0, 1],
];

export function cellKey(x: number, y: number): string {
  return x + "," + y;
}

/** BFS: 从 (sx, sy) 出发可达格子及距离；blocked 中列出的格子视为墙。 */
export function bfs(
  cells: HashMap<string, Cell>,
  sx: number,
  sy: number,
  blocked?: HashMap<string, boolean>,
): HashMap<string, number> {
  const dist = new HashMap<string, number>();
  const queue: Array<[number, number]> = [[sx, sy]];
  dist.set(cellKey(sx, sy), 0);
  for (let head = 0; head < queue.length; head++) {
    const pos = queue[head];
    const x = pos[0];
    const y = pos[1];
    const d = dist.get(cellKey(x, y)) ?? 0;
    for (const step of STEPS) {
      const nx = x + step[0];
      const ny = y + step[1];
      const key = cellKey(nx, ny);
      const cell = cells.get(key);
      if ((blocked ? blocked.has(key) : false) || !cell || cell.wall || dist.has(key)) continue;
      dist.set(key, d + 1);
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** 验证存在不踩陷阱的必胜路线: 先到钥匙 (门关着) -> 开门 -> 到达出口和所有宝物。 */
export function winnable(
  cells: HashMap<string, Cell>,
  items: HashMap<string, Item>,
  traps: string[],
  startKey: string,
  keyKey: string,
  doorKey: string,
  exitKey: string,
): boolean {
  const wall = new HashMap<string, boolean>();
  for (const t of traps) wall.set(t, true);
  if (doorKey) wall.set(doorKey, true);
  const start = startKey.split(",");
  const sx = Number(start[0]);
  const sy = Number(start[1]);
  if (!bfs(cells, sx, sy, wall).has(keyKey)) return false;
  wall.delete(doorKey);
  const all = bfs(cells, sx, sy, wall);
  if (!all.has(exitKey)) return false;
  for (const pair of items.entries()) if (pair[1] === "treasure" && !all.has(pair[0])) return false;
  return true;
}

export type GeneratedDungeon = {
  cells: HashMap<string, Cell>;
  items: HashMap<string, Item>;
  sx: number;
  sy: number;
};

export function generate(seed: number): GeneratedDungeon {
  const rng = makeRng(seed);
  const cells = new HashMap<string, Cell>();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++)
      cells.set(cellKey(x, y), { wall: true, exit: false, door: false, room: false });
  }
  // 3x2 宏网格各放一间房, 按蛇形顺序相连: 房间互不重叠, 连通性稳定
  const rooms: Room[] = [];
  for (const slot of ROOM_ORDER) {
    const col = slot[0];
    const row = slot[1];
    const w = 4 + Math.floor(rng() * 3);
    const h = 3 + Math.floor(rng() * 2);
    const x = col * 9 + 1 + Math.floor(rng() * (9 - w));
    const y = row * 6 + 1 + Math.floor(rng() * (6 - h));
    rooms.push({ x, y, w, h });
  }
  const carve = (x: number, y: number, room = false): void => {
    const c = cells.get(cellKey(x, y));
    if (c) {
      c.wall = false;
      if (room) c.room = true;
    }
  };
  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) carve(x, y, true);
    }
  }
  const center = (r: Room): [number, number] => [r.x + (r.w >> 1), r.y + (r.h >> 1)];
  const line = (x: number, y: number, tx: number, ty: number): void => {
    while (x !== tx) carve((x += Math.sign(tx - x)), y);
    while (y !== ty) carve(x, (y += Math.sign(ty - y)));
  };
  for (let i = 1; i < rooms.length; i++) {
    const a = center(rooms[i - 1]);
    const b = center(rooms[i]);
    if (rng() < 0.5) {
      line(a[0], a[1], b[0], a[1]);
      line(b[0], a[1], b[0], b[1]);
    } else {
      line(a[0], a[1], a[0], b[1]);
      line(a[0], b[1], b[0], b[1]);
    }
  }
  const startPos = center(rooms[0]);
  const endPos = center(rooms[rooms.length - 1]);
  const sx = startPos[0];
  const sy = startPos[1];
  const ex = endPos[0];
  const ey = endPos[1];
  const exitCell = cells.get(cellKey(ex, ey));
  if (exitCell) exitCell.exit = true;
  // 锁门选在真正的关口: 屏蔽它后至少 2 格不可达 (门自身 + 门后区域);
  // 钥匙放在门前可达区, 拿钥匙开门即可走遍全图, 保证必定可通关。
  const startKey = cellKey(sx, sy);
  const exitKey = cellKey(ex, ey);
  const fullReach = bfs(cells, sx, sy);
  const fullKeys: string[] = [];
  for (const pair of fullReach.entries())
    if (pair[0] !== startKey && pair[0] !== exitKey) fullKeys.push(pair[0]);
  const candidates = shuffle(fullKeys, rng);
  let doorKey = "";
  let reachable = fullReach;
  for (const candidate of candidates.slice(0, 80)) {
    const cut = new HashMap<string, boolean>();
    cut.set(candidate, true);
    const blocked = bfs(cells, sx, sy, cut);
    let roomFront = 0;
    for (const pair of blocked.entries()) {
      if (pair[0] !== startKey && pair[0] !== exitKey) {
        const c = cells.get(pair[0]);
        if (c && c.room) roomFront++;
      }
    }
    if (
      blocked.size >= TREASURE_COUNT + KEY_COUNT + 2 &&
      roomFront >= TREASURE_COUNT + KEY_COUNT + TRAP_COUNT &&
      fullReach.size - blocked.size >= (blocked.has(exitKey) ? 2 : 3)
    ) {
      doorKey = candidate;
      reachable = blocked;
      break;
    }
  }
  if (doorKey) {
    const doorCell = cells.get(doorKey);
    if (doorCell) doorCell.door = true;
  }
  const frontKeys: string[] = [];
  for (const pair of reachable.entries()) {
    if (pair[0] !== startKey && pair[0] !== exitKey && pair[0] !== doorKey) frontKeys.push(pair[0]);
  }
  const front = shuffle(frontKeys, rng);
  const items = new HashMap<string, Item>();
  let p = 0;
  let keyKey = "";
  for (let i = 0; i < (doorKey ? TREASURE_COUNT - 1 : TREASURE_COUNT); i++) items.set(front[p++], "treasure");
  for (let i = 0; i < KEY_COUNT; i++) {
    keyKey = front[p++];
    items.set(keyKey, "key");
  }
  if (doorKey) {
    const guardedKeys: string[] = [];
    for (const pair of fullReach.entries()) {
      if (pair[0] !== doorKey && pair[0] !== exitKey && !reachable.has(pair[0])) guardedKeys.push(pair[0]);
    }
    const guarded = shuffle(guardedKeys, rng);
    items.set(guarded[0], "treasure");
  }
  // 陷阱只放房间地板, 且每放一个都验证仍存在不踩陷阱的必胜路线
  const frontRoomKeys: string[] = [];
  for (let i = p; i < front.length; i++) {
    const c = cells.get(front[i]);
    if (c && c.room) frontRoomKeys.push(front[i]);
  }
  const frontRooms = shuffle(frontRoomKeys, rng);
  const traps: string[] = [];
  for (const k of frontRooms) {
    if (traps.length >= TRAP_COUNT) break;
    items.set(k, "trap");
    traps.push(k);
    if (!winnable(cells, items, traps, startKey, keyKey, doorKey, exitKey)) {
      traps.pop();
      items.delete(k);
    }
  }
  return { cells, items, sx, sy };
}

/** 方向指令表与按键映射表同样由手写 HashMap 驱动 */
export const MOVES = new HashMap<string, [number, number]>(7);
export const KEYMAP = new HashMap<string, string>(17);

const DIR_SETS: Array<[string, number, number]> = [
  ["w", 0, -1],
  ["s", 0, 1],
  ["a", -1, 0],
  ["d", 1, 0],
];
for (const entry of DIR_SETS) {
  MOVES.set(entry[0], [entry[1], entry[2]]);
  KEYMAP.set(entry[0], entry[0]);
}
const ARROW_SETS: Array<[string, string]> = [
  ["arrowup", "w"],
  ["arrowdown", "s"],
  ["arrowleft", "a"],
  ["arrowright", "d"],
];
for (const entry of ARROW_SETS) KEYMAP.set(entry[0], entry[1]);

export type MoveDir = "w" | "s" | "a" | "d";

export function dirLabel(dir: string): string {
  return dir === "w" ? "向上" : dir === "s" ? "向下" : dir === "a" ? "向左" : dir === "d" ? "向右" : dir;
}
