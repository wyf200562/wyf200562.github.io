/** 持久化战绩（localStorage；不可用时降级为仅本次会话有效） */
export type GameRecord = { wins: number; losses: number };

const RECORD_KEY = "hash-dungeon-record-v1";

export function emptyRecord(): GameRecord {
  return { wins: 0, losses: 0 };
}

export function loadRecord(): GameRecord {
  try {
    const raw = localStorage.getItem(RECORD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { wins?: unknown; losses?: unknown };
      return {
        wins: typeof parsed.wins === "number" && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0,
        losses: typeof parsed.losses === "number" && parsed.losses >= 0 ? Math.floor(parsed.losses) : 0,
      };
    }
  } catch {
    // 浏览器禁用 localStorage（隐私模式 / file:// 限制）时降级
  }
  return emptyRecord();
}

export function saveRecord(record: GameRecord): void {
  try {
    localStorage.setItem(RECORD_KEY, JSON.stringify({ wins: record.wins, losses: record.losses }));
  } catch {
    // 忽略写入失败
  }
}
