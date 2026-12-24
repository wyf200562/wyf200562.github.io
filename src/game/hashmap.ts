/**
 * 手写哈希表（从 web/main.ts 原样移植并补全类型）
 * 链地址法 + 素数桶数 + 装载因子 0.75 扩容 + 全量 rehash + 探测长度统计。
 * 游戏数据（cells / items / inventory / MOVES / KEYMAP）全部由它驱动。
 */

export const LOAD_LIMIT = 0.75;

export type HashStats = {
  /** 元素数量（不是 entries，界面统一叫“元素数量”） */
  entries: number;
  buckets: number;
  load: number;
  rehashes: number;
  collisions: number;
  avgProbe: number;
  maxProbe: number;
};

export type HashPair<K, V> = [K, V];
export type BucketSnapshot<V> = Array<Array<[string, V]>>;

export function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

export function nextPrime(n: number): number {
  let p = Math.max(3, n | 1);
  while (!isPrime(p)) p += 2;
  return p;
}

/** FNV-1a (string) / 整数混合终结器 (number) 的 32 位哈希 */
function hashKey(key: string | number): number {
  if (typeof key === "string") {
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
    return h >>> 0;
  }
  let h = key | 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

// buckets = [
//   [ ["hp", 10], ["mp", 5] ],   // 桶 0：链里有 2 个元素
//   [],                          // 桶 1：空
//   [ ["gold", 99] ]             // 桶 2：链里有 1 个元素
// ]
/** 链地址法 + 素数桶数 + 装载因子 0.75 扩容；支持 string / number 键。 */
export class HashMap<K extends string | number, V> {
  private buckets: Array<Array<[K, V]>> = [];
  count = 0;
  collisions = 0;
  rehashes = 0;
  probeTotal = 0;
  probeOps = 0;
  maxProbe = 0;

  constructor(initialBuckets = 11) {
    const n = nextPrime(initialBuckets);
    for (let i = 0; i < n; i++) this.buckets.push([]);
  }

  private hashCode(key: K): number {
    return hashKey(key);
  }

  private locate(key: K): [Array<[K, V]>, number] {
    const chain = this.buckets[this.hashCode(key) % this.buckets.length];
    for (let i = 0; i < chain.length; i++) if (chain[i][0] === key) return [chain, i];
    return [chain, -1];
  }

  private track(probes: number): void {
    this.probeTotal += probes;
    this.probeOps++;
    if (probes > this.maxProbe) this.maxProbe = probes;
  }

  get(key: K): V | undefined {
    const found = this.locate(key);
    const chain = found[0];
    const i = found[1];
    this.track(i >= 0 ? i + 1 : chain.length + 1);
    return i >= 0 ? chain[i][1] : undefined;
  }

  has(key: K): boolean {
    return this.locate(key)[1] >= 0;
  }

  set(key: K, value: V): void {
    const found = this.locate(key);
    const chain = found[0];
    const i = found[1];
    if (i >= 0) {
      chain[i][1] = value;
      this.track(i + 1);
      return;
    }
    chain.push([key, value]);
    this.count++;
    this.track(chain.length);
    if (chain.length > 1) this.collisions++;
    if (this.count / this.buckets.length > LOAD_LIMIT) this.rehash();
  }

  delete(key: K): boolean {
    const found = this.locate(key);
    const chain = found[0];
    const i = found[1];
    this.track(i >= 0 ? i + 1 : chain.length + 1);
    if (i < 0) return false;
    chain.splice(i, 1);
    this.count--;
    return true;
  }

  private rehash(): void {
    const old = this.entries();
    const n = nextPrime(this.buckets.length * 2);
    this.buckets = [];
    for (let i = 0; i < n; i++) this.buckets.push([]);
    for (const pair of old) this.buckets[this.hashCode(pair[0]) % n].push([pair[0], pair[1]]);
    this.rehashes++;
  }

  get size(): number {
    return this.count;
  }

  get bucketCount(): number {
    return this.buckets.length;
  }

  entries(): Array<[K, V]> {
    const out: Array<[K, V]> = [];
    for (const chain of this.buckets) {
      for (const pair of chain) out.push([pair[0], pair[1]]);
    }
    return out;
  }

  values(): V[] {
    const out: V[] = [];
    for (const chain of this.buckets) {
      for (const pair of chain) out.push(pair[1]);
    }
    return out;
  }

  keys(): K[] {
    const out: K[] = [];
    for (const chain of this.buckets) {
      for (const pair of chain) out.push(pair[0]);
    }
    return out;
  }

  hashOf(key: K): number {
    return this.hashCode(key);
  }

  /** 每个桶的链（按桶下标 0..n-1），用于可视化与 diff */
  snapshot(): Array<Array<[K, V]>> {
    return this.buckets.map((chain) => chain.map((pair): [K, V] => [pair[0], pair[1]]));
  }

  stats(): HashStats {
    return {
      entries: this.count,
      buckets: this.buckets.length,
      load: this.count / this.buckets.length,
      rehashes: this.rehashes,
      collisions: this.collisions,
      maxProbe: this.maxProbe,
      avgProbe: this.probeOps > 0 ? this.probeTotal / this.probeOps : 0,
    };
  }
}
