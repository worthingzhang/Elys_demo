# 零微调纯视觉交互脚手架（Layered Visual Harness）受控实验报告

> **生成时间（UTC）**：`2026-12-16T20:57:05Z` ｜ **测试规模**：`N=18`（6 域 × 3 题，零主题重叠）｜ **跨家族裁判**：`deepseek-ai/DeepSeek-V4.1-Flash`（AB+BA 双向换位，`Swap-Disagree` 保留在分母 `N=18`）｜ **本次实验真实增量 API 费用**：**¥2.9095 / ¥8.00 增量上限**（全项目累计 ¥19.2191 / ¥25.00）
> **离线交互画廊一键启动**：`cd harness_exp/report && python3 -m http.server 8010` → 浏览器打开 `http://127.0.0.1:8010/harness_gallery.html`

## 一、验证什么（核心科学问题）

**不改一行模型权重、不做任何微调（Zero-Training）**，仅把 Three.js 3D 场景生成脚手架（Harness）从传统“一口气盲写（`Group A`）”升级为“3 步增量分层盲建（`Group B`）”与“3 步边看边建（`Group C`，每步仅追加查看单张最新渲染四视图 + 中性坐标清单）”，能否在 **8B 轻量开源基座** 与 **32B 中等开源基座** 上分别释放显著的 3D 质量跃迁？更重要的是，在严格控制步骤数、分层结构和重试回退机制完全一致后，**纯视觉反馈本身（`C vs B`）贡献了多少真实因果净增益？**

## 二、怎么验证（3 组单变量严格隔离设计）

| 实验组 | 建造方式 | 输入上下文 | 失败重试与回退 | 对照目的 |
|---|---|---|---|---|
| **Group A（一口气盲写）** | 1 步输出完整 `buildScene` | 仅任务书文本 | 无（单次生成基线） | 衡量传统单轮纯文本生成的基线水平 |
| **Group B（3 步盲建）** | Append-Only 3 层：`Layer 1 → 2 → 3`（共享 `registry`） | 任务书 + 已接受前层代码 + **严格中性 `registry_manifest.json`**（**0 图像，0 缺陷告警**） | 每层至多 1 次纯文本报错重试；仍失败则回退丢弃该层、保留前层 | 剥离“分步拆解 + 坐标清单 + 确定性回退”带来的纯结构收益 |
| **Group C（3 步边看边建）** | Append-Only 3 层：`Layer 1 → 2 → 3`（与 B 共享**完全同一份 Stage 1**） | 与 B **逐字符一致**的文本上下文 + **仅 1 张最新有效 `diag_4view.png`**（滑窗 1 图，绝不喂错误占位图）+ 2–4 句 `<visual_check>` | 与 B **100% 相同**（重试同样为纯文本，绝不传错误图） | **严格单变量检验**：`C vs B` = 纯视觉渲染反馈的真实因果净增益 |

> **采样与长度预算透明说明**：`temperature=0.2, top_p=0.9`；所有分层阶段（8B & 32B 的 Stage 1/2/3 与重试）均采用统一 `max_tokens=2600`（由 Gate H2 先导审计将 1600 上调至 2600 以消除截断）；`8B Group A` 只读复用前序实验完全同源的 `G0` 单轮基线（`max_tokens=2048`），`32B Group A` 采用 `max_tokens=3072`。

## 三、核心量化结论：8B 与 32B 双主表

### 3.1 Track 1 · 8B 本地基座 (Qwen3-VL-8B-Instruct, 4-bit)

| 组别 | Exec@1 ↑ | NonBlank@1 ↑ | StateProbe 全量 / 可运行 ↑ | 阶段演进 (`S1 → S2 → S3`) | 层回退率 (回退题数) | 端到端平均 Token | 双向主裁判 (`DeepSeek-V4.1-Flash`) |
|---|---:|---:|---:|---|---:|---:|---|
| Group A | 11.1% | 11.1% | **9.16** / 82.47 | —（单步） | — | 2,546 | —（单次基线） |
| Group B | 100.0% | 100.0% | **66.37** / 66.37 | 56.9 → 60.5 → **66.4** | 16.7% (9/18) | 18,815 | vs A: **66.7%** (12W/0L/2T/4SD, N=18, p=0.0005 *) |
| **Group C** | 100.0% | 100.0% | **62.78** / 62.78 | 56.9 → 59.6 → **62.8** | 7.4% (4/18) | 19,514 | vs B: **33.3%** (6W/5L/3T/4SD, N=18, p=1.0000)<br/>vs A: **38.9%** (7W/1L/1T/9SD, N=18, p=0.0703) |

### 3.2 Track 2 · 32B 云端基座 (Qwen3-VL-32B-Instruct)

| 组别 | Exec@1 ↑ | NonBlank@1 ↑ | StateProbe 全量 / 可运行 ↑ | 阶段演进 (`S1 → S2 → S3`) | 层回退率 (回退题数) | 端到端平均 Token | 双向主裁判 (`DeepSeek-V4.1-Flash`) |
|---|---:|---:|---:|---|---:|---:|---|
| Group A | 66.7% | 66.7% | **42.43** / 63.65 | —（单步） | — | 2,712 | —（单次基线） |
| Group B | 100.0% | 100.0% | **67.58** / 67.58 | 64.2 → 60.0 → **67.6** | 9.3% (4/18) | 14,346 | vs A: **72.2%** (13W/2L/0T/3SD, N=18, p=0.0074 *) |
| **Group C** | 100.0% | 100.0% | **69.70** / 69.70 | 64.2 → 59.0 → **69.7** | 5.6% (3/18) | 17,357 | vs B: **38.9%** (7W/6L/0T/5SD, N=18, p=1.0000)<br/>vs A: **77.8%** (14W/3L/0T/1SD, N=18, p=0.0127 *) |

### 3.3 3 分钟诚实核心发现

- **8B 轨道（`Qwen/Qwen3-VL-8B-Instruct`）**：分层脚手架相对一口气盲写（`C vs A`）正向但未达 p<0.05 显著（7W/1L/1T/9SD, p=0.0703, StateProbe `+53.62`，Exec `11.1% → 100.0%`）；纯结构分解增益（`B vs A`）为 12W/0L（p=0.0005）；**纯视觉因果净增益（`C vs B`）正向但未达 p<0.05 显著**（6W/5L/3T/4SD, 决胜胜率 54.5%, p=1.0000, StateProbe `-3.59`）。
- **32B 轨道（`Qwen/Qwen3-VL-32B-Instruct`）**：分层脚手架相对一口气盲写（`C vs A`）显著成立（14W/3L/0T/1SD, p=0.0127, StateProbe `+27.27`，Exec `66.7% → 100.0%`）；纯结构分解增益（`B vs A`）为 13W/2L（p=0.0074）；**纯视觉因果净增益（`C vs B`）正向但未达 p<0.05 显著**（7W/6L/0T/5SD, 决胜胜率 53.8%, p=1.0000, StateProbe `+2.12`）。

## 四、肉眼可见的“看图生长”代表案例与诚实局限

### 4.1 Top 3 生长与视觉净增益代表案例

#### 案例 1：`[8B] machines_026` — Twin-Leaf Bascule Canal Span（机械装置 (machines)）
- **三组对比**：`A` **0.0** → `B` **59.3** → `C` **82.8**（`C−A = +82.8`，`C−B = +23.5`）｜ **Group C 生长曲线**：`S1 55.0 → S2 62.7 → S3 82.8` ｜ 裁判：`C vs B` = `left_win`，`C vs A` = `left_win`

| A 一口气盲写 | B 3步盲建 | C 3步边看边建（终稿） |
|:---:|:---:|:---:|
| ![8b machines_026 A](assets/8b_machines_026_A_clean_hero.png) | ![8b machines_026 B](assets/8b_machines_026_B_clean_hero.png) | ![8b machines_026 C](assets/8b_machines_026_C_clean_hero.png) |
| 0.0/100 · [4-View](assets/8b_machines_026_A_diag_4view.png) · [3D](live_scenes/8b_machines_026_A.html) | 59.3/100 · [4-View](assets/8b_machines_026_B_diag_4view.png) · [3D](live_scenes/8b_machines_026_B.html) | **82.8/100** · [4-View](assets/8b_machines_026_C_diag_4view.png) · [3D](live_scenes/8b_machines_026_C.html) |

**Group C 三阶段生长三联图（Stage 1 骨架 → Stage 2 组装对齐 → Stage 3 细节交互）**：

| Stage 1 骨架 (`layer1`) | Stage 2 组装对齐 (`+layer2`) | Stage 3 细节交互 (`+layer3`) |
|:---:|:---:|:---:|
| ![S1](assets/8b_machines_026_C_stage1_clean_hero.png) | ![S2](assets/8b_machines_026_C_stage2_clean_hero.png) | ![S3](assets/8b_machines_026_C_stage3_clean_hero.png) |
| S1: 55.0/100 · [4-View](assets/8b_machines_026_C_stage1_diag_4view.png) | S2: 62.7/100 · [4-View](assets/8b_machines_026_C_stage2_diag_4view.png) | S3: **82.8/100** · [4-View](assets/8b_machines_026_C_stage3_diag_4view.png) |

- **Stage 2 `<visual_check>`**：Twin ashlar piers symmetrically flank the central channel, with truss leaves meeting flush at x=0. Channel water reflects sky, pier bases flush at y=0. Rear counterweights and traffic barriers are not yet visible. Camera framing is tight on structure, but rear elements need spatial integration.
- **Stage 3 `<visual_check>`**：The scene shows symmetrical twin-leaf bascule span with clean flush closure at x=0. Deck leaves and counterweights align perfectly with pier trunnions. Traffic barriers pivot cleanly on approach curbs. Beacons glow vividly. Camera framing is tight but slightly elevated; subtle ground plane contact and pier-to-channe...
- **跨家族双向裁判（`C vs B`）**：AB: Candidate A shows a cleaner, more symmetric bascule span: in [2] FRONT ELEVATION the two piers and horizontal deck align flush at center with no vertical step, and [3] TOP-DOWN confirms bilateral symmetry an... ｜ BA: Candidate B shows a coherent, symmetric bascule span with twin piers, truss leaves, counterweights, and barrier arms grounded on y=0 across all four views, whereas Candidate A's [1]/[2] views are extremely d...

#### 案例 2：`[32B] architecture_028` — Parabolic Concrete Aviation Hangar（地标建筑 (architecture)）
- **三组对比**：`A` **0.0** → `B` **43.6** → `C` **64.6**（`C−A = +64.6`，`C−B = +21.0`）｜ **Group C 生长曲线**：`S1 56.8 → S2 58.6 → S3 64.6` ｜ 裁判：`C vs B` = `left_win`，`C vs A` = `left_win`

| A 一口气盲写 | B 3步盲建 | C 3步边看边建（终稿） |
|:---:|:---:|:---:|
| ![32b architecture_028 A](assets/32b_architecture_028_A_clean_hero.png) | ![32b architecture_028 B](assets/32b_architecture_028_B_clean_hero.png) | ![32b architecture_028 C](assets/32b_architecture_028_C_clean_hero.png) |
| 0.0/100 · [4-View](assets/32b_architecture_028_A_diag_4view.png) · [3D](live_scenes/32b_architecture_028_A.html) | 43.6/100 · [4-View](assets/32b_architecture_028_B_diag_4view.png) · [3D](live_scenes/32b_architecture_028_B.html) | **64.6/100** · [4-View](assets/32b_architecture_028_C_diag_4view.png) · [3D](live_scenes/32b_architecture_028_C.html) |

**Group C 三阶段生长三联图（Stage 1 骨架 → Stage 2 组装对齐 → Stage 3 细节交互）**：

| Stage 1 骨架 (`layer1`) | Stage 2 组装对齐 (`+layer2`) | Stage 3 细节交互 (`+layer3`) |
|:---:|:---:|:---:|
| ![S1](assets/32b_architecture_028_C_stage1_clean_hero.png) | ![S2](assets/32b_architecture_028_C_stage2_clean_hero.png) | ![S3](assets/32b_architecture_028_C_stage3_clean_hero.png) |
| S1: 56.8/100 · [4-View](assets/32b_architecture_028_C_stage1_diag_4view.png) | S2: 58.6/100 · [4-View](assets/32b_architecture_028_C_stage2_diag_4view.png) | S3: **64.6/100** · [4-View](assets/32b_architecture_028_C_stage3_diag_4view.png) |

- **Stage 2 `<visual_check>`**：The current scene shows a simplified parabolic vault (cylinder) with 7 vertical ribs and an annex attached to the right. The vault is centered at (0,0,0) with ribs spaced every 4m from -12 to +12 on X, but the ribs are currently vertical beams, not curved arches following the vault’s parabola. The ground is a flat p...
- **Stage 3 `<visual_check>`**：The parabolic vault shell and external ribs are well-aligned along the central axis, with the 7 ribs symmetrically spaced and following the parabolic curve. The hangar doors are centered and properly seated on the front track, with the aircraft positioned cleanly inside the bay. The operations annex attaches flush t...
- **跨家族双向裁判（`C vs B`）**：AB: Candidate A presents a coherent, grounded hangar scene: [2] front elevation shows symmetric vertical ribs, twin beacon masts, and a flat-roofed annex flush at y=0, while [3] top-down confirms a clean parabol... ｜ BA: Candidate B renders a complete, grounded scene with a recognizable parabolic vault, seven symmetric arch ribs, annex, and aircraft visible in [1]-[4], whereas Candidate A's views are dominated by a flat slab...

#### 案例 3：`[8B] scifi_space_027` — Twin-Barrel Electromagnetic Railgun Turret（太空科幻 (scifi_space)）
- **三组对比**：`A` **0.0** → `B` **71.6** → `C` **71.6**（`C−A = +71.6`，`C−B = +0.0`）｜ **Group C 生长曲线**：`S1 58.4 → S2 64.6 → S3 71.6` ｜ 裁判：`C vs B` = `left_win`，`C vs A` = `left_win`

| A 一口气盲写 | B 3步盲建 | C 3步边看边建（终稿） |
|:---:|:---:|:---:|
| ![8b scifi_space_027 A](assets/8b_scifi_space_027_A_clean_hero.png) | ![8b scifi_space_027 B](assets/8b_scifi_space_027_B_clean_hero.png) | ![8b scifi_space_027 C](assets/8b_scifi_space_027_C_clean_hero.png) |
| 0.0/100 · [4-View](assets/8b_scifi_space_027_A_diag_4view.png) · [3D](live_scenes/8b_scifi_space_027_A.html) | 71.6/100 · [4-View](assets/8b_scifi_space_027_B_diag_4view.png) · [3D](live_scenes/8b_scifi_space_027_B.html) | **71.6/100** · [4-View](assets/8b_scifi_space_027_C_diag_4view.png) · [3D](live_scenes/8b_scifi_space_027_C.html) |

**Group C 三阶段生长三联图（Stage 1 骨架 → Stage 2 组装对齐 → Stage 3 细节交互）**：

| Stage 1 骨架 (`layer1`) | Stage 2 组装对齐 (`+layer2`) | Stage 3 细节交互 (`+layer3`) |
|:---:|:---:|:---:|
| ![S1](assets/8b_scifi_space_027_C_stage1_clean_hero.png) | ![S2](assets/8b_scifi_space_027_C_stage2_clean_hero.png) | ![S3](assets/8b_scifi_space_027_C_stage3_clean_hero.png) |
| S1: 58.4/100 · [4-View](assets/8b_scifi_space_027_C_stage1_diag_4view.png) | S2: 64.6/100 · [4-View](assets/8b_scifi_space_027_C_stage2_diag_4view.png) | S3: **71.6/100** · [4-View](assets/8b_scifi_space_027_C_stage3_diag_4view.png) |

- **Stage 2 `<visual_check>`**：Octagonal bunker foundation correctly anchored at y=0 with symmetric catwalk rails and recessed vents. Turret structure appears centered atop bunker roof deck. Twin barrels are parallel and aligned with trunnion axis. Capacitor banks and elevation cylinders are symmetrically flanking breech. Lighting and shadows sug...
- **Stage 3 `<visual_check>`**：The octagonal bunker foundation is correctly grounded at y=0 with symmetrical vents and catwalk rails. The turret housing sits cleanly atop the bearing ring, and the twin rails are perfectly parallel with consistent coil spacing. Capacitor banks are balanced rearward, and the elevation cylinders flank the breech sym...
- **跨家族双向裁判（`C vs B`）**：AB: Candidate A's diagnostic views [1]-[4] show a complete, well-grounded turret with a clearly visible octagonal bunker, symmetric twin barrels, capacitor cylinders, and a coherent rear counterweight, whereas C... ｜ BA: Candidate B's hero [1] and diagnostics [2][3][4] show a complete, grounded turret with visible twin barrels, copper coils, capacitor cylinders, and rear counterweight, whereas Candidate A's hero [1] is an ex...

### 4.2 诚实局限与失败 / 回退案例

#### 局限案例 1：`[32B] nature_028` — Split Giant Amethyst Crystal Outcrop（自然景观 (nature)）
- **表现**：`A=61.9` ｜ `B=57.6`（回退阶段 `[]`）｜ `C=47.2`（回退阶段 `[]`）｜ `C vs B = right_win`，`C vs A = right_win`
- **裁判理由（`C vs B`）**：AB: Candidate B shows clearly readable 3D structure: in [2] FRONT ELEVATION and [3] TOP-DOWN the two geode halves are distinct, grounded on the grid, and separated by a clean gap, while Candidate A's views [1]-[4] are nea... ｜ BA: Candidate A shows clearly grounded, symmetric geode halves with visible banded agate rim liners and a coherent clamshell silhouette in [1]-[4], while Candidate B's shells are nearly pure black with no visible rim deta...

#### 局限案例 2：`[32B] interactive_toys_028` — Interactive Ferrofluid Spike Dish（交互玩具 (interactive_toys)）
- **表现**：`A=79.0` ｜ `B=84.9`（回退阶段 `[]`）｜ `C=76.5`（回退阶段 `[]`）｜ `C vs B = right_win`，`C vs A = right_win`
- **裁判理由（`C vs B`）**：AB: Both candidates render the same ferrofluid dish concept, but Candidate B's hero [1] and front elevation [2] show a more complete, correctly seated structure: the copper retaining ring, dark ferrofluid pool, and rim LE... ｜ BA: Candidate A's hero [1] and front elevation [2] show a more complete pedestal with a visible copper retaining ring, seated dish, and a distinct rim LED ring, whereas Candidate B's [1]/[2] omit the copper ring and LED d...

---

## 技术附录（Technical Appendix）

### 附录 A：Gate H2 单变量隔离与同源 Stage 1 完整性审计

- **8B 轨道**：`all_verified=True` ｜ Shared Stage 1 SHA-256 匹配 `18/18` ｜ Group B 零图像核验 `18/18`。
- **32B 轨道**：`all_verified=True` ｜ Shared Stage 1 SHA-256 匹配 `18/18` ｜ Group B 零图像核验 `18/18`。
- **Gate H2 真实 32B 载荷先导审计（`architecture_026`）**：`shared_context_exact_match=True`，`group_b_images=0`，`group_c_images=1`，`forbidden_hits(B/C)=[]/[]`。

### 附录 B：全量双向裁判明细、五维 StateProbe 分项与 6 域分布

**B.1 跨家族双向裁判全明细（`DeepSeek-V4.1-Flash`，`Swap-Disagree` 保留在 `N` 分母中）**：

| 轨道 | 对比组 | N | Left Win | Right Win | Tie | Swap-Disagree | Invalid | 一致胜率 (W/N) | 决胜胜率 | 换位一致率 | 双侧 p 值 | A 位选率 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `8B` | `C_vs_B` | 18 | 6 | 5 | 3 | 4 | 0 | 33.3% | 54.5% | 77.8% | 1.0000 | 36.7% |
| `8B` | `C_vs_A` | 18 | 7 | 1 | 1 | 9 | 0 | 38.9% | 87.5% | 50.0% | 0.0703 | 69.2% |
| `8B` | `B_vs_A` | 18 | 12 | 0 | 2 | 4 | 0 | 66.7% | 100.0% | 77.8% | 0.0005 | 58.6% |
| `32B` | `C_vs_B` | 18 | 7 | 6 | 0 | 5 | 0 | 38.9% | 53.8% | 72.2% | 1.0000 | 47.2% |
| `32B` | `C_vs_A` | 18 | 14 | 3 | 0 | 1 | 0 | 77.8% | 82.4% | 94.4% | 0.0127 | 52.8% |
| `32B` | `B_vs_A` | 18 | 13 | 2 | 0 | 3 | 0 | 72.2% | 86.7% | 83.3% | 0.0074 | 58.3% |

**B.2 确定性 StateProbe 五维分项均分（全量均值 / 括号为可运行均值）**：

| 轨道 / 组别 | 几何 (/20) | 接地 (/25) | 防穿模 (/20) | 取景 (/15) | UI (/20) | 总分 (/100) |
|---|---:|---:|---:|---:|---:|---:|
| `8B` **Group A** | 2.1 (19.1) | 2.8 (25.0) | 2.2 (20.0) | 1.4 (12.3) | 0.7 (6.0) | **9.16** (82.47) |
| `8B` **Group B** | 16.5 (16.5) | 15.5 (15.5) | 18.8 (18.8) | 6.9 (6.9) | 8.7 (8.7) | **66.37** (66.37) |
| `8B` **Group C** | 15.8 (15.8) | 14.3 (14.3) | 15.3 (15.3) | 6.4 (6.4) | 11.1 (11.1) | **62.78** (62.78) |
| `32B` **Group A** | 13.3 (19.9) | 7.8 (11.7) | 9.7 (14.5) | 3.4 (5.2) | 8.3 (12.4) | **42.43** (63.65) |
| `32B` **Group B** | 19.6 (19.6) | 16.9 (16.9) | 15.1 (15.1) | 6.7 (6.7) | 9.3 (9.3) | **67.58** (67.58) |
| `32B` **Group C** | 19.9 (19.9) | 16.4 (16.4) | 15.5 (15.5) | 6.4 (6.4) | 11.5 (11.5) | **69.70** (69.70) |

**B.3 六大领域全量 StateProbe 均分明细**：

| 轨道 | 领域 | Group A (Run) | Group B (Run) | Group C (Run) | C − A | C − B |
|---|---|---:|---:|---:|---:|---:|
| `8B` | 地标建筑 (architecture) | 0.0 (0/3) | 70.7 (3/3) | **55.4** (3/3) | +55.4 | -15.3 |
| `8B` | 室内微缩 (indoor_diorama) | 0.0 (0/3) | 67.4 (3/3) | **72.9** (3/3) | +72.9 | +5.5 |
| `8B` | 机械装置 (machines) | 0.0 (0/3) | 65.7 (3/3) | **70.8** (3/3) | +70.8 | +5.2 |
| `8B` | 自然景观 (nature) | 28.7 (1/3) | 66.6 (3/3) | **50.3** (3/3) | +21.6 | -16.3 |
| `8B` | 太空科幻 (scifi_space) | 0.0 (0/3) | 62.8 (3/3) | **60.1** (3/3) | +60.1 | -2.7 |
| `8B` | 交互玩具 (interactive_toys) | 26.3 (1/3) | 65.1 (3/3) | **67.2** (3/3) | +40.9 | +2.1 |
| `32B` | 地标建筑 (architecture) | 49.1 (2/3) | 66.1 (3/3) | **78.7** (3/3) | +29.7 | +12.7 |
| `32B` | 室内微缩 (indoor_diorama) | 33.8 (2/3) | 66.0 (3/3) | **69.4** (3/3) | +35.6 | +3.4 |
| `32B` | 机械装置 (machines) | 26.3 (1/3) | 68.0 (3/3) | **70.4** (3/3) | +44.2 | +2.4 |
| `32B` | 自然景观 (nature) | 30.7 (2/3) | 64.7 (3/3) | **53.2** (3/3) | +22.5 | -11.5 |
| `32B` | 太空科幻 (scifi_space) | 61.3 (3/3) | 70.6 (3/3) | **77.9** (3/3) | +16.6 | +7.3 |
| `32B` | 交互玩具 (interactive_toys) | 53.5 (2/3) | 70.1 (3/3) | **68.6** (3/3) | +15.1 | -1.5 |

### 附录 C：1:1 真实增量 API 计费台账（直接核算自 `outputs/api_usage_ledger.jsonl`）

| 阶段 (`phase`) | 成功调用 | 失败调用 | Prompt Tokens | Completion Tokens | Total Tokens | 预估花费 (RMB) |
|---|---:|---:|---:|---:|---:|---:|
| `harness_32b_gen` | 122 | 0 | 413,376 | 165,204 | 578,580 | ¥1.1601 |
| `harness_judge` | 216 | 0 | 713,916 | 24,045 | 737,961 | ¥1.6442 |
| `harness_pilot` | 11 | 0 | 32,609 | 16,174 | 48,783 | ¥0.1051 |
| **本次 Harness 实验增量合计** | **349** | **0** | **1,159,901** | **205,423** | **1,365,324** | **¥2.9095** |
| *前序微调实验基线（只读保留）* | *956* | *0* | *—* | *—* | *—* | *¥16.3097* |
| **全仓库累计总计** | **1305** | **0** | — | — | — | **¥19.2191** |

> **双重预算红线核验**：本次增量费用 **¥2.9095 ≤ ¥8.00 RMB**，全仓库累计费用 **¥19.2191 ≤ ¥25.00 RMB**，与账本末行 `cumulative_cost_rmb = ¥19.2191` 1:1 核对一致。
