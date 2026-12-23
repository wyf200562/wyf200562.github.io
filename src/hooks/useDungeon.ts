import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_SEED,
  DEMO_INTERVAL,
  DEMO_SCRIPT,
  H,
  KEYMAP,
  MAX_LOG,
  W,
  type GameEvent,
  type Item,
  type LogEntry,
  type Tile,
} from "@/game/dungeon";
import { Game, type GameStatus } from "@/game/game";
import type { HashStats } from "@/game/hashmap";
import { loadRecord, saveRecord, type GameRecord } from "@/game/record";
import {
  diffSnapshots,
  formatVizValue,
  opInfoForChanges,
  snapshotTable,
  type VizChange,
  type VizOpInfo,
  type VizSnapshot,
} from "@/game/viz";

export type LoadPoint = {
  move: number;
  itemsLoad: number;
  inventoryLoad: number;
  cellsLoad: number;
};

export type LogItem = LogEntry & { id: number };

export type DungeonView = {
  seed: number;
  tiles: Tile[];
  px: number;
  py: number;
  hp: number;
  steps: number;
  status: GameStatus;
  keys: number;
  treasures: number;
  items: VizSnapshot<Item>;
  inventory: VizSnapshot<number>;
  cellsStats: HashStats;
  itemsStats: HashStats;
  inventoryStats: HashStats;
  changes: VizChange[];
  opItems: VizOpInfo;
  opInventory: VizOpInfo;
  log: LogItem[];
  history: LoadPoint[];
};

const IDLE_ITEMS = "等待操作（走到 T / K / ^ 上试试）";
const IDLE_INV = "等待操作（拾取道具或开门会修改这里）";
const MAX_HISTORY = 240;

let logSeq = 0;

function idleItems(): VizOpInfo {
  return { text: IDLE_ITEMS, kind: "idle", rehashed: false };
}

function idleInventory(): VizOpInfo {
  return { text: IDLE_INV, kind: "idle", rehashed: false };
}

function randomSeed(avoid: number): number {
  let s = 100000000 + Math.floor(Math.random() * 900000000);
  for (let tries = 0; s === avoid && tries < 8; tries++)
    s = 100000000 + Math.floor(Math.random() * 900000000);
  if (s === avoid) s = avoid + 1;
  return s;
}

const INTRO_EVENTS: GameEvent[] = [
  { text: "钥匙 K 可打开锁门 D；陷阱 ^ 扣 2 HP；带着至少 1 件宝物抵达出口 E 即获胜。", kind: "info" },
  { text: "欢迎来到地牢寻宝！用 WASD / 方向键或下方方向键移动。", kind: "info" },
];

/** 新事件插到最前面（与 web/main.ts 的日志顺序一致） */
function logEvents(prev: LogItem[], events: GameEvent[], turn: number): LogItem[] {
  if (events.length === 0) return prev;
  const fresh: LogItem[] = [];
  for (const ev of events) {
    logSeq += 1;
    fresh.unshift({ id: logSeq, turn, text: ev.text, kind: ev.kind });
  }
  return [...fresh, ...prev].slice(0, MAX_LOG);
}

function tilesOf(game: Game): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) tiles.push(game.tileAt(x, y));
  }
  return tiles;
}

function historyPoint(game: Game): LoadPoint {
  return {
    move: game.steps,
    itemsLoad: game.items.stats().load,
    inventoryLoad: game.inventory.stats().load,
    cellsLoad: game.cells.stats().load,
  };
}

function appendHistory(prev: LoadPoint[], game: Game): LoadPoint[] {
  // 让曲线每一步都有落点：步数没变（撞墙 / 门没开）时不追加
  if (prev.length > 0 && prev[prev.length - 1].move === game.steps) {
    return [...prev.slice(0, -1), historyPoint(game)];
  }
  return [...prev, historyPoint(game)].slice(-MAX_HISTORY);
}

function snapshotItems(game: Game): VizSnapshot<Item> {
  return snapshotTable(game.items, formatVizValue);
}

function snapshotInventory(game: Game): VizSnapshot<number> {
  return snapshotTable(game.inventory, (n) => String(n));
}

type ViewExtras = {
  changes: VizChange[];
  opItems: VizOpInfo;
  opInventory: VizOpInfo;
  log: LogItem[];
  history: LoadPoint[];
};

function makeView(game: Game, extras: ViewExtras): DungeonView {
  return {
    seed: game.seed,
    tiles: tilesOf(game),
    px: game.px,
    py: game.py,
    hp: game.hp,
    steps: game.steps,
    status: game.status(),
    keys: game.inventory.get("keys") ?? 0,
    treasures: game.inventory.get("treasures") ?? 0,
    items: snapshotItems(game),
    inventory: snapshotInventory(game),
    cellsStats: game.cells.stats(),
    itemsStats: game.items.stats(),
    inventoryStats: game.inventory.stats(),
    ...extras,
  };
}

function initialLog(events: GameEvent[]): LogItem[] {
  return logEvents([], events, 0);
}

/**
 * 一局地牢的 React 状态容器。
 * 可变的 Game 实例放在 state 中（只在事件处理器 / 定时器里调用它的方法），
 * 每次操作后把只读快照 DungeonView 写进 state 触发渲染。
 */
export function useDungeon() {
  const [game, setGame] = useState<Game>(() => new Game(DEFAULT_SEED));
  const [view, setView] = useState<DungeonView>(() =>
    makeView(game, {
      changes: [],
      opItems: idleItems(),
      opInventory: idleInventory(),
      log: initialLog([
        ...INTRO_EVENTS,
        { text: `初始地牢种子 ${DEFAULT_SEED}，点击「新游戏」换一张随机地图。`, kind: "info" },
      ]),
      history: [historyPoint(game)],
    }),
  );
  const [record, setRecord] = useState<GameRecord>(() => loadRecord());
  const [recorded, setRecorded] = useState(false);
  const [hurtSeq, setHurtSeq] = useState(0);
  const [demoRunning, setDemoRunning] = useState(false);

  /** 当前两张可视化表的“上一次操作说明”（只在回调里读写，不参与渲染） */
  const opsRef = useRef<{ items: VizOpInfo; inventory: VizOpInfo }>({
    items: idleItems(),
    inventory: idleInventory(),
  });
  const demoIndexRef = useRef(0);

  const applyMove = useCallback(
    (dir: string): void => {
      if (game.over()) return;
      const beforeItems = snapshotItems(game);
      const beforeInventory = snapshotInventory(game);
      const res = game.step(dir);

      let itemChanges: VizChange[] = [];
      let invChanges: VizChange[] = [];
      if (res.moved) {
        itemChanges = diffSnapshots("items", beforeItems, snapshotItems(game), (k) => game.items.hashOf(k));
        invChanges = diffSnapshots("inventory", beforeInventory, snapshotInventory(game), (k) =>
          game.inventory.hashOf(k),
        );
        if (itemChanges.length > 0) {
          opsRef.current = { ...opsRef.current, items: opInfoForChanges(itemChanges, IDLE_ITEMS) };
        }
        if (invChanges.length > 0) {
          opsRef.current = { ...opsRef.current, inventory: opInfoForChanges(invChanges, IDLE_INV) };
        }
      }

      if (game.over() && !recorded) {
        const nextRecord: GameRecord = game.won
          ? { wins: record.wins + 1, losses: record.losses }
          : { wins: record.wins, losses: record.losses + 1 };
        saveRecord(nextRecord);
        setRecord(nextRecord);
        setRecorded(true);
      }
      if (res.damaged) setHurtSeq((n) => n + 1);

      const changes = [...itemChanges, ...invChanges];
      const ops = opsRef.current;
      setView((prev) =>
        makeView(game, {
          changes,
          opItems: ops.items,
          opInventory: ops.inventory,
          log: logEvents(prev.log, res.events, game.steps),
          history: res.moved ? appendHistory(prev.history, game) : prev.history,
        }),
      );
    },
    [game, record, recorded],
  );

  const startWith = useCallback((next: Game, events: GameEvent[]): void => {
    opsRef.current = { items: idleItems(), inventory: idleInventory() };
    setGame(next);
    setRecorded(false);
    setHurtSeq(0);
    setView(
      makeView(next, {
        changes: [],
        opItems: opsRef.current.items,
        opInventory: opsRef.current.inventory,
        log: initialLog(events),
        history: [historyPoint(next)],
      }),
    );
  }, []);

  // 自动演示：固定种子 + 固定通关路线，每 180ms 走一步
  useEffect(() => {
    if (!demoRunning) return;
    const timer = window.setInterval(() => {
      const ch = DEMO_SCRIPT.charAt(demoIndexRef.current);
      if (!ch || game.over()) {
        setDemoRunning(false);
        return;
      }
      demoIndexRef.current += 1;
      applyMove(ch);
      if (game.over() || demoIndexRef.current >= DEMO_SCRIPT.length) setDemoRunning(false);
    }, DEMO_INTERVAL);
    return () => window.clearInterval(timer);
  }, [demoRunning, game, applyMove]);

  // 键盘：WASD / 方向键（KEYMAP 是手写 HashMap: arrowup -> w ...）
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent): void => {
      const key = ev.key;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const target = ev.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) return;
      }
      if (key === "ArrowUp" || key === "ArrowDown" || key === "ArrowLeft" || key === "ArrowRight")
        ev.preventDefault();
      const mapped = KEYMAP.get(key.toLowerCase());
      if (!mapped) return;
      setDemoRunning(false);
      applyMove(mapped);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyMove]);

  const move = useCallback(
    (dir: string): void => {
      setDemoRunning(false);
      applyMove(dir);
    },
    [applyMove],
  );

  const newGame = useCallback((): void => {
    setDemoRunning(false);
    const next = new Game(randomSeed(game.seed));
    startWith(next, [{ text: `开始新游戏，随机种子 ${next.seed}`, kind: "info" }]);
  }, [game.seed, startWith]);

  const replay = useCallback((): void => {
    setDemoRunning(false);
    const seed = game.seed;
    const next = new Game(seed);
    startWith(next, [{ text: `重玩本局，种子 ${seed}`, kind: "info" }]);
  }, [game.seed, startWith]);

  const toggleDemo = useCallback((): void => {
    if (demoRunning) {
      setDemoRunning(false);
      return;
    }
    const next = new Game(DEFAULT_SEED);
    demoIndexRef.current = 0;
    startWith(next, [{ text: `自动演示开始：固定种子 ${DEFAULT_SEED}，将自动走完通关路线`, kind: "info" }]);
    setDemoRunning(true);
  }, [demoRunning, startWith]);

  const stopDemo = useCallback((): void => {
    setDemoRunning(false);
  }, []);

  return { view, record, hurtSeq, demoRunning, actions: { move, newGame, replay, toggleDemo, stopDemo } };
}
