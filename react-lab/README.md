# react-lab · 地牢寻宝 React 界面实验

把 `hash-dungeon` 的完整游戏逻辑（手写 `HashMap` + `Game` + 随机地牢生成 + 自动演示 + localStorage 战绩）
原样移植进一个独立的 **React 19 + TypeScript + Vite** 工程，并用几套 React 生态库重做界面：

- **Motion（`motion` 包，`motion/react`）**：玩家棋子的 spring 位移、哈希表节点的 FLIP 搬移（`LayoutGroup` + `layoutId`）、
  插入 / 删除的 `AnimatePresence`、结算弹层进出场、日志与轨迹滑入。
- **shadcn/ui 风格组件 + Tailwind CSS v4**：`Button` / `Card` / `Badge` / `Tabs` / `Tooltip`（Radix 原语 + CVA + `cn`）。
- **Magic UI 组件**：`NumberTicker`（HUD 与统计数字滚动）、`BorderBeam`（rehash / 结算卡片的描边流光）、
  `AnimatedGridPattern`（顶栏背景网格与闪烁方格）。
- **Recharts**：Load Factor 随步数变化折线图、道具表桶负载分布柱状图。

`playground/` 未做任何改动；原有 `web/` 构建脚本与 `index.html` 也未改动。

---

## 快速开始

```bash
cd react-lab
npm install          # 首次安装依赖

npm run dev          # 开发服务器：http://localhost:5174 （严格模式，避开 playground 的 5173）
npm run lint         # ESLint 扁平配置 + 类型感知规则
npm run build        # tsc --noEmit && vite build → dist/
npm run preview      # 预览构建产物：http://localhost:4174
```

> 需要 Node.js ≥ 20.19（Vite 8 的要求）；开发环境实测 Node 24.13 / npm 11.6。

### 操作方式

- **移动**：键盘 `W A S D` / 方向键，或棋盘下方的屏幕方向键。
- **新游戏 / 重玩本局 / 自动演示**：棋盘右下角三个按钮；自动演示用固定种子 `20261217` 走内置 47 步通关路线。
- **实时哈希表**（首屏右栏，与棋盘并排）：真实 `items` 与 `inventory` 两张表；悬停桶下标或节点可看 `hash → 取模 → 链上位置 / 探测次数`。
- **角色状态条**：单行紧凑横条（HP 红心 + 钥匙 / 宝物 / 步数），不占首屏大块空间。
- **沙盒实验**标签：独立的小表，初始 Bucket 数量 5，输入 key/value 或点「连续插入直到扩容」触发 `5 → 11 → 23` 扩容。
- **统计图表**标签：Recharts 折线图 / 柱状图 + 三张表统计对照。

---

## 目录结构

```
react-lab/
├─ index.html                  # 入口 HTML（含 favicon / 中文 meta）
├─ vite.config.ts              # react + @tailwindcss/vite；端口 5174，@ → ./src
├─ tsconfig.json               # 单 tsconfig，strict + noUnusedLocals + verbatimModuleSyntax
├─ eslint.config.js            # ESLint 10 flat config（见下）
├─ public/favicon.svg          # 金色 @ 徽标
└─ src/
   ├─ main.tsx                 # createRoot + StrictMode
   ├─ App.tsx                  # 页面骨架：Header / 左栏棋盘+日志 / 右栏 HUD+实时哈希表+cells 统计 / Tabs / 结算弹层
   ├─ index.css                # Tailwind v4 入口 + shadcn 设计令牌 + 少量自定义 keyframes
   ├─ game/                    # 纯逻辑，不依赖 React
   │  ├─ hashmap.ts            # 手写 HashMap（链地址法 / 素数桶数 / 0.75 扩容 / 全量 rehash / 探测统计）
   │  ├─ rng.ts                # mulberry32 + Fisher–Yates
   │  ├─ dungeon.ts            # 常量、types、cellKey、bfs、winnable、generate、MOVES / KEYMAP、dirLabel
   │  ├─ game.ts               # Game 类（step / tileAt / hud / result / status）
   │  ├─ viz.ts                # 快照 snapshotTable、diffSnapshots、opInfoForChanges、hexHash、tone
   │  └─ record.ts             # localStorage 战绩读写（键 hash-dungeon-record-v1）
   ├─ hooks/useDungeon.ts      # useDungeon：Game 实例 + 只读视图快照 + 自动演示定时器 + 键盘监听
   ├─ lib/utils.ts             # cn()（clsx + tailwind-merge）
   └─ components/
      ├─ GameBoard.tsx         # 29×13 棋盘（@container + cqw 字体，玩家 motion.div 弹簧移动）
      ├─ GameLog.tsx           # 冒险日志（Motion layout + AnimatePresence）
      ├─ HudCard.tsx           # 角色状态：HP 红心、钥匙/宝物/步数（NumberTicker）、种子、战绩
      ├─ StatsCard.tsx         # cells 表实时统计 + Load Factor 进度条 + 三表摘要
      ├─ HashVisualizer.tsx    # HashVisualizer（桶列 + 链）与 HashTableCard（卡片外壳 + BorderBeam）
      ├─ Sandbox.tsx           # 沙盒表：表单 / 自动插入 / 删除 / 清空 / 操作轨迹
      ├─ Charts.tsx            # Recharts 折线图 + 柱状图 + 三表对照
      ├─ GameOverOverlay.tsx   # 胜负结算弹层
      ├─ ui/                   # shadcn 风格：badge / button / card / tabs / tooltip
      └─ magicui/              # Magic UI 风格：animated-grid-pattern / border-beam / number-ticker
```

---

## 游戏逻辑移植

`src/game/*` 与 `web/main.ts` 一一对应，规则、常量、随机序列完全一致（相同种子生成相同地牢）：

- `cells`、`items`、`inventory`（`HashMap<string, number>(5)`）、`MOVES`、`KEYMAP` 全部是手写 `HashMap`。
  游戏数据不使用 JS 内置 `Map` / `Set`，也不拿普通对象当字典；`viz.ts` 的 diff 临时索引也换成了手写 `HashMap`。
- React 不管哈希表内部状态：`useDungeon` 每次操作后调用 `snapshotTable()` 把两张表拍成只读快照放进 state 渲染。
- 每次移动前后各拍一次快照，用 `diffSnapshots()` 推断 `insert / update / delete / move(rehash)`、命中桶、探测次数，
  用于高亮节点、显示操作说明、驱动动画 key。
- 自动演示、`winnable()` 必胜路线校验、扣血、开门、胜负判定与 `localStorage` 战绩（键 `hash-dungeon-record-v1`）
  都与 `web/main.ts` 相同；一局结束后点击「再来一局」不会重置战绩。

---

## 依赖与实际用途

| 库 | 版本 | 用在哪里 |
| --- | --- | --- |
| `react` / `react-dom` | 19.3 | 全部 UI；`StrictMode` 下通过 ESLint 与运行时验证 |
| `motion` | 15.0 | `motion/react`：`LayoutGroup` + `layoutId`（rehash 时节点跨桶 FLIP）、`layout`（桶列重排、列表）、`AnimatePresence`（节点/日志/轨迹进出场、结算弹层）、`MotionConfig reducedMotion="user"`；Magic UI 组件内部的 `useMotionValue` / `useSpring` / `useInView` |
| `tailwindcss` + `@tailwindcss/vite` | 4.3 | Tailwind v4 CSS-first：`@import "tailwindcss"` + `@theme inline` 映射 shadcn 令牌（`bg-card` / `text-muted-foreground` / `border-border` …） |
| `@radix-ui/react-tabs` / `react-tooltip` / `react-slot` | 1.2 / 1.5 / 1.5 | `Tabs`（沙盒实验 / 统计图表两个标签）、`Tooltip`（哈希节点、桶、战绩说明）、`Button asChild` 所需的 Slot |
| `class-variance-authority` + `clsx` + `tailwind-merge` | 0.7 / 2.1 / 3.7 | shadcn 变体定义与 `cn()` |
| `lucide-react` | 1.96 | 图标（Heart / KeyRound / Gem / Footprints / Dices / Trophy / Swords / WandSparkles …） |
| `recharts` | 3.11 | `LoadHistoryChart`（items / inventory 的 Load Factor 折线 + 0.75 `ReferenceLine` + 自定义 Tooltip）、`BucketLoadChart`（items 每个桶的链长柱状图，自定义 `Cell` 着色） |
| `lucide-react` 之外的 Magic UI 代码 | 手抄进 `components/magicui/` | `NumberTicker`、`BorderBeam`、`AnimatedGridPattern`（轻量离线实现，不依赖 Magic UI CLI 或 `tw-animate-css`） |

### 各库用到的具体效果

- **Motion FLIP（核心）**：
  - 节点 `motion.div` 带 `layoutId={\`${tableId}-node-${key}\`}`，包在 `LayoutGroup` 里。rehash 后同一个 key 换到新桶的列里，
    React 复用同一个元素，Motion 用 FLIP 把节点从旧位置平滑搬到新位置；桶列自身用 `layout` 重新排布，
    `5 → 11 → 23` 个列会像弹簧一样铺开。
  - 插入节点 `initial → animate` 弹入；删除节点从树里移除后由 `AnimatePresence mode="popLayout"` 保留并模糊淡出，
    同链其它节点同时上移。
  - 游戏 `items` 表在可预见的步数内不会扩容（最多 7 个元素 / 11 桶），所以真实表的动画主要是拾取道具时的
    `delete` 淡出 + 桶命中高亮 + 底部操作说明；真正的 `layoutId` 搬移在「沙盒实验」里触发。
- **Magic UI**：
  - `NumberTicker`：HUD 钥匙 / 宝物 / 步数，以及统计卡的 元素数量 / Bucket 数量 / Load Factor（3 位小数），
    数值变化时弹簧滚动到新值。
  - `BorderBeam`：哈希表卡片 `op.rehashed === true` 时亮起紫色描边流光；胜负结算卡片常驻流光。
  - `AnimatedGridPattern`：顶栏的 SVG 网格 + 闪烁方格（位置由确定性伪随机生成，避免在渲染期调用 `Math.random`）。
- **Recharts**：切到「统计图表」标签时才懒加载（`React.lazy` + `Suspense`），首次加载后图表随步数实时更新；
  `isAnimationActive={false}` 避免 180 ms 一步的自动演示时反复重播动画。

---

## ESLint 配置

`eslint.config.js` 使用 ESLint 10 原生扁平配置（`defineConfig` + `globalIgnores`），对 `**/*.{ts,tsx}` 生效：

- `@eslint/js` 的 `recommended` 基础规则；
- `typescript-eslint` 的 `recommendedTypeChecked`（**类型感知**规则，通过 `parserOptions.projectService: true` 自动找 `tsconfig.json`）——
  例如 `no-floating-promises`、`no-misused-promises`、`no-explicit-any`、`restrict-template-expressions` 等；
- `eslint-plugin-react-hooks` 7.x 的 `configs.flat["recommended-latest"]`（`rules-of-hooks`、`exhaustive-deps`，
  以及 React Compiler 配套的 `purity`、`refs`、`set-state-in-effect`、`immutability` 等新规则）；
- `eslint-plugin-react-refresh` 的 `configs.vite()`（`only-export-components`，保证组件文件可被 Fast Refresh 热更新）；
- 额外约定：未使用变量需以 `_` 开头；类型导入必须用 `import type`（`consistent-type-imports`）。

`npm run lint` 即 `eslint .`，忽略 `dist` 与 `node_modules`。没有安装 `eslint-config-prettier` 之类冲突项，
本项目也未引入 Prettier 配置（源码按 110 列手工/一次性格式化）。

**版本选择说明**：`typescript-eslint@8.77` 的 peer 范围是 `typescript >=4.8.4 <6.1.0`，因此这里锁定
`typescript ~6.0.3`（`playground/` 里的 TS 7.1 目前不被 typescript-eslint 支持）。其余依赖随 2026-12 的 npm latest。
如果以后 typescript-eslint 支持 TS 7，可以直接升级，无需改配置。

---

## 设计取舍与注意事项

- **为什么有「沙盒实验」**：游戏里 `cells` 生成后固定 377 个元素 / 797 个 Bucket（生成期已完成 6 次扩容），
  游戏过程中不再扩容；`items` 最多 7 个元素 / 11 桶，`inventory` 初始为空，最多 2 个元素 / 5 桶。真实表用来看拾取 / 更新 / 删除的实时可视化，
  扩容 FLIP 动画则放到从 5 个 Bucket 起步的沙盒表里演示（5 桶时第 4 个元素 `4/5 = 0.8 > 0.75` → 11 桶；
  第 9 个元素 `9/11 ≈ 0.818` → 23 桶）。
- **`BorderBeam` 的遮罩**：只使用标准 `mask-composite: intersect`。最初同时写了 `-webkit-mask-composite: xor`，
  Chrome 会把它当成 `exclude`，遮罩失效、光束变成一大块渐变方块（已修复并截图核对）。
- **Tailwind v4 令牌**：`src/index.css` 里 `:root` 定义 shadcn 的 CSS 变量，再用 `@theme inline` 映射成
  `bg-background`、`border-border`、`rounded-lg` 等工具类；没有 `tailwind.config.js`，也没有 `tailwindcss-animate`，
  Tooltip 的淡入用几行自定义 `@keyframes` 实现。
- **沙盒标签保留状态**：沙盒的 `TabsContent` 用了 `forceMount` + `data-[state=inactive]:hidden`，
  切去看图表再切回来时沙盒表和操作轨迹不会丢；它的入场动画在首次可见时播放。
- **按需加载**：`Charts`（Recharts 约 454 kB）和 `Sandbox` 用 `React.lazy` 拆成独立 chunk，
  主包约 493 kB（gzip ≈ 164 kB），构建时不再出现 500 kB 体积警告。
- **键盘事件**：全局 `keydown` 在焦点位于 `input / textarea / select / contentEditable` 时直接返回（也不拦截方向键），
  所以在沙盒输入框里打 `wasd` 不会误移动角色。
- **战绩存储**：`localStorage` 被禁用时静默降级为仅本次会话有效（与 `web/main.ts` 一致）；本工程没有后端。
- **数字滚动**：`NumberTicker` 沿用 Magic UI 的弹簧参数，首次进入视口时从 0 滚到目标值（约 2 秒），
  截图或自动化测试如果卡在动画中途可能读到中间值，等待 1 秒以上即可。
- **可访问性**：棋盘是 `role="img"` + `aria-label`，方向键与图标按钮有 `aria-label` / `title`，
  Load Factor 进度条是 `role="progressbar"`；`MotionConfig reducedMotion="user"` 在系统开启减弱动态效果时
  跳过位移 / 缩放 / layout 动画（CSS 的出口呼吸光也受 `prefers-reduced-motion` 约束）。

### 下一步可以做的

- 把 `Sandbox` 的「操作轨迹」做成可回放的时间线，并与节点高亮逐步联动。
- 给 `Charts` 增加 cells 表在生成阶段的 Load Factor 曲线（把 `generate()` 的每次扩容事件记下来）。
- 用 `React.lazy` 之外再做 `rollup`/rolldown 手动分包，或换更轻的图表实现，进一步压缩首屏体积。
- 把 `NumberTicker` 的初始值改为当前值（而非从 0 起跳），让首屏数字立刻可读。

---

## 验证记录（2026-12-23）

- `npm run lint`：**0 error / 0 warning**。另用临时探针文件确认类型感知规则确实生效
  （`no-floating-promises`、`no-explicit-any` 均按预期报错后删除探针）。
- `npm run build`：`tsc --noEmit` 与 `vite build` 均通过，无 TypeScript 错误、无体积警告。
  产物：`index-*.js 493.23 kB (gzip 164.16)`、`Charts-*.js 453.80 kB (gzip 127.39)`、`Sandbox-*.js 10.27 kB`、`index-*.css 63.95 kB`。
- **运行时冒烟**：用本机 Chrome headless + DevTools Protocol 分别对 `npm run preview`（4174，构建产物）与
  `npm run dev`（5174，StrictMode）跑完同一套流程，均无 console error / warning / 未捕获异常：
  1. 棋盘渲染 377 个格子，`s` 键移动后步数变为 1；
  2. 自动演示跑完 47 步通关，弹层显示「寻宝成功！3/3 宝物」，`localStorage` 写入 `{"wins":1,"losses":0}`；
  3. 「再来一局」关闭弹层并换成新随机种子；
  4. 沙盒第一次自动插入 → 元素数量 4、Bucket 数量 11；第二次 → 元素数量 9、Bucket 数量 23；1440 宽度下
     23 列 `scrollWidth === clientWidth === 1334`，无需横向滚动；
  5. 统计图表渲染 2 个 Recharts SVG（折线含 2 条曲线），数据点与步数一致；
  6. 1440 与 390 两种视口截图核对布局（390 下为单列，哈希表可横向滚动）。
