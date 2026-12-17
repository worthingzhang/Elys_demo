# 小模型“看图修 3D 代码”闭环微调实验报告（3 分钟执行摘要 + 技术附录）

> **生成时间（UTC）**：`2026-12-16T15:51:35Z` ｜ **学生基座**：`Qwen/Qwen3-VL-8B-Instruct`（4-bit NF4 QLoRA）｜ **跨家族教师**：`deepseek-ai/DeepSeek-V4.1-Flash` ｜ **跨家族主裁判**：`Qwen/Qwen3-VL-32B-Instruct` ｜ **留出测试集**：`N=30`（6 域 × 5 题，零主题重叠）｜ **全流程真实 API 总支出**：**¥16.3097 / ¥25.00 RMB**
> **离线交互画廊一键启动**：`cd outputs/report && python3 -m http.server 8000` → 浏览器打开 `http://127.0.0.1:8000/eval_gallery.html`

## 一、验证什么（核心科学问题）

轻量级开源视觉语言模型（8B 参数）在单次编写 Three.js 3D 场景代码时，普遍面临运行崩溃、物体浮空/穿模、构图裁切和僵尸交互控件等痛点。本实验验证一个聚焦、可复现的闭环问题：**仅用 ~230 条经双门控筛选的 On-Policy 渲染修正轨迹进行 LoRA 微调，让 8B 小模型“看自己的渲染四视图修 3D 代码”（`G4`），究竟能带来多大真实净增益？**
我们同步回答三个递进子问题：
1. **端到端闭环价值（`G4 vs G0`）**：看图自修正相比单次盲写，能提升多少可运行率、`StateProbe` 几何/交互得分与盲测视觉胜率？
2. **微调相对零样本的增益（`G4 vs G3`）**：On-Policy 监督微调相比未微调原模型直接看图，是否显著提升修复效果并抑制“越改越坏”的修正退化？
3. **纯视觉模态的真实因果净增益（`G4 vs G_novis`）**：与**完全相同过滤数据集、相同 rsLoRA 超参、但不输入渲染图微调**的对照组 `G_novis` 公平比拼，证明模型是否真正利用了四视图渲染像素而非仅靠文本代码先验。

## 二、怎么验证（4 组同源草稿受控实验设计）

在完全隔离的 **30 道留出测试题**（6 域 × 5 题，零主题重叠）上执行严格**同源草稿配对（Shared-Draft Paired Evaluation）**：`G3`、`G_novis`、`G4` 全部以 `G0` 生成的完全同一份 `v1` 代码与 `diag_4view.png`（SHA-256 逐题核验一致）为起点执行单轮修复；主裁判采用与教师完全跨家族隔离的 `Qwen/Qwen3-VL-32B-Instruct`，对全部 5 组核心对比执行 **AB + BA 双向换位评审**（`Swap-Disagree` 严格计入总分母 `N`），并用双侧精确二项检验（`scipy.stats.binomtest`）检验统计显著性。

| 实验组 | 模型权重 | 输入条件 | 对照目的 |
|---|---|---|---|
| **G0 盲写** | Base Qwen3-VL-8B | 仅任务书文本（无修正） | 单次生成基线；锁定共享 `v1` 草稿与四视图 |
| **G3 原模型看图** | Base Qwen3-VL-8B | 任务书 + `v1` + **四视图诊断图** + `StateProbe` | 衡量未微调 8B VLM 零样本看图修 3D 的上限与退化率 |
| **G_novis 不看图微调** | **Model B QLoRA**（`freeze_aligner=true`） | 任务书 + `v1` + `StateProbe`（**无图像输入**） | 严格 1:1 同数据/同超参纯文本对照，剥离微调文本先验 |
| **G4 看图微调（主方法）** | **Model A QLoRA**（`freeze_aligner=false`） | 任务书 + `v1` + **四视图诊断图** + `StateProbe` | 核心验证：On-Policy 视觉+探针闭环微调的综合与视觉净增益 |
| **G4+Guard（工程补充）** | Model A + 确定性门控 | 零额外推理/API：若 G4 崩溃或黑屏则确定性回退 G0 | 诚实轨迹可部署安全兜底（杜绝执行退化） |

## 三、核心量化结论（主表）

| 组别 | Exec@1 ↑ | NonBlank@1 ↑ | 崩溃修复率 ↑ | 修正退化率 ↓ (执行/裁判) | StateProbe 全量 / 可运行 ↑ | vs G0 双向一致胜率 (p 值) | 单场景端到端 Token |
|---|---:|---:|---:|---:|---:|---|---:|
| G0 | 16.7% | 16.7% | —（25 题失败） | — | **12.59** / 75.53 | —（基线） | 2,540 |
| G3 | 23.3% | 23.3% | 8.0% (2/25) | 0.0% (0/0) | **16.88** / 72.35 | **6.7%** (2W/0L/26T/2SD, N=30, p=0.5000) | 8,532 |
| G_novis | 63.3% | 63.3% | 60.0% (15/25) | 6.7% (2/2) | **48.17** / 80.28 | **56.7%** (17W/2L/9T/2SD, N=30, p=0.0007 *) | 7,515 |
| **G4** | 63.3% | 56.7% | 52.0% (13/25) | 6.7% (2/2) | **39.13** / 73.37 | **60.0%** (18W/2L/10T/0SD, N=30, p=0.0004 *) | 8,738 |
| **G4+Guard** | 60.0% | 60.0% | 52.0% (13/25) | 0.0% (0/0) | **44.51** / 74.19 | **53.3%** (16W/0L/14T/0SD, N=30, p=3.05e-05 *) | 8,738 |

**关键正面对照（跨组双向换位裁判，总分母 `N=30`，含 `Swap-Disagree`）**：
- **视觉净增益（`G4 vs G_novis`）**：**33.3%** (10W/8L/7T/5SD, N=30, p=0.8145) ｜ 决胜胜率 **55.6%** ｜ 全量 StateProbe 差值 `-9.04` 分
- **微调相对零样本增益（`G4 vs G3`）**：**60.0%** (18W/2L/10T/0SD, N=30, p=0.0004 *) ｜ 决胜胜率 **90.0%** ｜ 全量 StateProbe 差值 `+22.25` 分
- **确定性安全兜底（`G4+Guard`）**：触发回退 **14/30** 题，将执行退化压降至 **0**，总退化率 `0.0%`。

## 四、肉眼可见的典型案例剖析

### 4.1 Top 视觉提升与视觉净增益代表案例

#### 案例 1：`scifi_space_027` — Twin-Barrel Electromagnetic Railgun Turret（太空科幻 (scifi_space)）
- **量化跃迁**：`G0` **0.0** → `G3` **0.0** → `G_novis` **0.0** → `G4` **78.6**（`G4−G0 = +78.6`，`G4−G_novis = +78.6`）｜ 裁判：`G4 vs G0` = `left_win`，`G4 vs G_novis` = `left_win`

| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |
|:---:|:---:|:---:|:---:|
| ![scifi_space_027 G0](assets/scifi_space_027_G0_clean_hero.png) | ![scifi_space_027 G3](assets/scifi_space_027_G3_clean_hero.png) | ![scifi_space_027 G_novis](assets/scifi_space_027_G_novis_clean_hero.png) | ![scifi_space_027 G4](assets/scifi_space_027_G4_clean_hero.png) |
| 0.0/100 · [4-View](assets/scifi_space_027_G0_diag_4view.png) · [3D](live_scenes/scifi_space_027_G0.html) | 0.0/100 · [4-View](assets/scifi_space_027_G3_diag_4view.png) · [3D](live_scenes/scifi_space_027_G3.html) | 0.0/100 · [4-View](assets/scifi_space_027_G_novis_diag_4view.png) · [3D](live_scenes/scifi_space_027_G_novis.html) | **78.6/100** · [4-View](assets/scifi_space_027_G4_diag_4view.png) · [3D](live_scenes/scifi_space_027_G4.html) |

- **StateProbe 五维跃迁（G0 → G4）**：几何 `0.0→20.0`、接地 `0.0→15.0`、防穿模 `0.0→20.0`、取景 `0.0→3.6`、UI `0.0→20.0`
- **G4 `<visual_observation>` 摘录**：The diagnostic render is a full-screen red crash banner, not a scene: "RENDER FAILED / DIAGNOSTIC ERROR PLACEHOLDER", Task ID scifi_space_027_G0, load_ok=False, exec_ok=False, probe_score=0.0. StateProbe confirms total failure: geo=0/20, gnd=0/25, clip=0/20, frm=0/15, ui=0/20, m=0, t=0, min=[0,0,0], size=[0,0,0], Frame w=0.00,h=0.00, Px std=0, fg=0.00, UI...
- **G4 `<edit_plan>` 摘录**：1. Rebuild module from scratch: complete `buildScene` with closing brace, no truncation. 2. Ground octagonal concrete bunker (y=0) with sloped top deck, recessed vents, catwalk rail; tag `isGround`. 3. Nest turret/azimuth ring/coils/barrels/capacitors inside grounded parent gr...
- **双向主裁判理由（`G4 vs G0`）**：AB: Candidate A delivers a valid 3D scene with a coherent, grounded structure: the central black turret sits on y=0 as shown in [3] TOP-DOWN, with surrounding dark blocks forming a symmetric foundation. The cyan elements ... ｜ BA: Candidate A's render failed with a JavaScript syntax error, producing a diagnostic placeholder instead of a valid 3D scene. Candidate B successfully rendered a coherent 3D scene with a central dark turret, cyan glowin...
- **双向主裁判理由（`G4 vs G_novis`）**：AB: Candidate A produces a valid 3D scene with a coherent structure resembling a railgun turret, grounded on y=0 as shown in [3] TOP-DOWN, with symmetrically placed elements and no floating or clipping issues in [2] FRONT... ｜ BA: Candidate A's renders are entirely failed with JS syntax errors, showing no 3D scene. Candidate B presents a valid 3D scene with a central dark turret, cyan glowing elements, and surrounding blocks, grounded on y=0 as...

#### 案例 2：`interactive_toys_029` — Interactive Miura-Ori Folding Panel（交互玩具 (interactive_toys)）
- **量化跃迁**：`G0` **0.0** → `G3` **80.9** → `G_novis` **100.0** → `G4` **96.4**（`G4−G0 = +96.4`，`G4−G_novis = -3.6`）｜ 裁判：`G4 vs G0` = `left_win`，`G4 vs G_novis` = `left_win`

| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |
|:---:|:---:|:---:|:---:|
| ![interactive_toys_029 G0](assets/interactive_toys_029_G0_clean_hero.png) | ![interactive_toys_029 G3](assets/interactive_toys_029_G3_clean_hero.png) | ![interactive_toys_029 G_novis](assets/interactive_toys_029_G_novis_clean_hero.png) | ![interactive_toys_029 G4](assets/interactive_toys_029_G4_clean_hero.png) |
| 0.0/100 · [4-View](assets/interactive_toys_029_G0_diag_4view.png) · [3D](live_scenes/interactive_toys_029_G0.html) | 80.9/100 · [4-View](assets/interactive_toys_029_G3_diag_4view.png) · [3D](live_scenes/interactive_toys_029_G3.html) | 100.0/100 · [4-View](assets/interactive_toys_029_G_novis_diag_4view.png) · [3D](live_scenes/interactive_toys_029_G_novis.html) | **96.4/100** · [4-View](assets/interactive_toys_029_G4_diag_4view.png) · [3D](live_scenes/interactive_toys_029_G4.html) |

- **StateProbe 五维跃迁（G0 → G4）**：几何 `0.0→20.0`、接地 `0.0→25.0`、防穿模 `0.0→20.0`、取景 `0.0→11.4`、UI `0.0→20.0`
- **G4 `<visual_observation>` 摘录**：The diagnostic render is a full crash banner: `load_ok=False`, `exec_ok=False`, `probe_score=0.0`, and no geometry rendered (geo=0/20, gnd=0/25, clip=0/20, frm=0/15, ui=0/20). The page error is unambiguous: `THREE.ParallelogramGeometry is not a constructor` at `buildScene` line 32. Root cause: `THREE.ParallelogramGeometry` is a utility function, not a cla...
- **G4 `<edit_plan>` 摘录**：1. Replace `ParallelogramGeometry` with a real `BoxGeometry`-based parallelogram via `new THREE.BoxGeometry(w,h,depth)` plus `rotation.y` to create the slanted facet. 2. Rebuild grounded plinth (isGround, y=0) with steel frame + oak plinth + twin rear rails; nest Miura group a...
- **双向主裁判理由（`G4 vs G0`）**：AB: Candidate A delivers a valid 3D render with a coherent Miura-Ori structure on a grounded plinth, as shown in [1] HERO 3/4, [2] FRONT ELEVATION, and [3] TOP-DOWN views, where the tessellation sits flush on y=0 with cle... ｜ BA: Candidate A's render failed with a JavaScript error (THREE.ParallelogramGeometry is not a constructor), resulting in a blank diagnostic placeholder. Candidate B successfully rendered a valid 3D scene with a 4x4 Miura-...
- **双向主裁判理由（`G4 vs G_novis`）**：AB: Candidate A's scene is a valid, grounded 3D representation of the Miura-Ori folding panel with correct y=0 alignment and flush contact on the plinth, as confirmed in [2] Front Elevation and [3] Top-Down views. The 4x4... ｜ BA: Candidate B's 4-view diagnostic (Image 4) shows a structurally coherent, symmetric 4x4 Miura-Ori tessellation with clean grounding on y=0, visible in [3] TOP-DOWN and [2] FRONT ELEVATION, and complete rear-side geomet...

#### 案例 3：`architecture_028` — Parabolic Concrete Aviation Hangar（地标建筑 (architecture)）
- **量化跃迁**：`G0` **0.0** → `G3` **0.0** → `G_novis` **78.8** → `G4` **84.0**（`G4−G0 = +84.0`，`G4−G_novis = +5.2`）｜ 裁判：`G4 vs G0` = `left_win`，`G4 vs G_novis` = `left_win`

| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |
|:---:|:---:|:---:|:---:|
| ![architecture_028 G0](assets/architecture_028_G0_clean_hero.png) | ![architecture_028 G3](assets/architecture_028_G3_clean_hero.png) | ![architecture_028 G_novis](assets/architecture_028_G_novis_clean_hero.png) | ![architecture_028 G4](assets/architecture_028_G4_clean_hero.png) |
| 0.0/100 · [4-View](assets/architecture_028_G0_diag_4view.png) · [3D](live_scenes/architecture_028_G0.html) | 0.0/100 · [4-View](assets/architecture_028_G3_diag_4view.png) · [3D](live_scenes/architecture_028_G3.html) | 78.8/100 · [4-View](assets/architecture_028_G_novis_diag_4view.png) · [3D](live_scenes/architecture_028_G_novis.html) | **84.0/100** · [4-View](assets/architecture_028_G4_diag_4view.png) · [3D](live_scenes/architecture_028_G4.html) |

- **StateProbe 五维跃迁（G0 → G4）**：几何 `0.0→20.0`、接地 `0.0→25.0`、防穿模 `0.0→20.0`、取景 `0.0→6.0`、UI `0.0→13.0`
- **G4 `<visual_observation>` 摘录**：The diagnostic render is a full red crash banner, not a scene: "RENDER FAILED / DIAGNOSTIC ERROR PLACEHOLDER", `load_ok=False`, `exec_ok=False`, `probe_score=0.0`. StateProbe confirms total failure: `geo=0/20, gnd=0/25, clip=0/20, frm=0/15, ui=0/20`, `m=0,t=0`, `size=[0,0,0]`, `Px:std=0,fg=0.00`, `UI(0/0)`. The root cause is explicit in the page error: `S...
- **G4 `<edit_plan>` 摘录**：1. Rebuild module fully closed: no truncated loops, no dangling braces; return `buildScene`. 2. Ground tarmac apron at y=0 (isGround) with yellow taxiway plane; nest hangar/annex/beacons inside grounded groups. 3. Replace sphere vault with parabolic thin-shell (CylinderGeometr...
- **双向主裁判理由（`G4 vs G0`）**：AB: Candidate A delivers a valid 3D scene with a coherent parabolic hangar structure, grounded on y=0 as shown in [2] FRONT ELEVATION and [3] TOP-DOWN, with symmetrical ribs and a clear operations annex. Candidate B's ren... ｜ BA: Candidate A's renders are entirely failed with JS syntax errors, showing no 3D scene. Candidate B presents a valid 3D scene with a parabolic hangar, tarmac, and annex, grounded at y=0 as shown in [2] and [3]. The stru...
- **双向主裁判理由（`G4 vs G_novis`）**：AB: Candidate A's 4-view diagnostic shows a structurally coherent hangar with proper y=0 grounding in [2] and [3], symmetrical arch ribs, and a complete rear in [4]. Candidate B's [2] and [4] reveal a floating, incomplete... ｜ BA: Candidate B demonstrates superior spatial grounding and structural integrity: in [2] FRONT ELEVATION, the hangar vault and annex sit flush on y=0 with no floating; [3] TOP-DOWN shows correct alignment of the seven rib...

### 4.2 诚实的失败 / 退化案例剖析

#### 失败案例 1：`nature_028` — Split Giant Amethyst Crystal Outcrop（自然景观 (nature)）
- **失败类型**：执行退化（G0 可运行→G4 不可运行）；视觉裁判退化（双向输给 G0）；双向输给 G_novis ｜ **Guard 兜底**：已触发 `G4+Guard` 确定性回退至 G0，成功拦截执行退化。
- **分数表现**：`G0` 86.0 → `G3` 86.0 → `G_novis` 78.8 → `G4` **0.0**（`G4−G0 = -86.0`，`G4−G_novis = -78.8`）

| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |
|:---:|:---:|:---:|:---:|
| ![nature_028 G0](assets/nature_028_G0_clean_hero.png) | ![nature_028 G3](assets/nature_028_G3_clean_hero.png) | ![nature_028 G_novis](assets/nature_028_G_novis_clean_hero.png) | ![nature_028 G4](assets/nature_028_G4_clean_hero.png) |
| 86.0/100 · [4-View](assets/nature_028_G0_diag_4view.png) · [3D](live_scenes/nature_028_G0.html) | 86.0/100 · [4-View](assets/nature_028_G3_diag_4view.png) · [3D](live_scenes/nature_028_G3.html) | 78.8/100 · [4-View](assets/nature_028_G_novis_diag_4view.png) · [3D](live_scenes/nature_028_G_novis.html) | 0.0/100 · [4-View](assets/nature_028_G4_diag_4view.png) · [3D](live_scenes/nature_028_G4.html) |

- **G4 `<visual_observation>`**：[1] HERO shows a tiny dark blob with scattered violet cubes floating in a black void — no geode shells, no terrace, no camera framing. [2] FRONT reveals a flat black slab with a thin purple bar and two small grey discs; the "geodes" are invisible because shells are scaled 2×2×2 boxes at y=0, buri...
- **双向裁判理由（`G4 vs G0`）**：AB: Candidate B demonstrates superior spatial grounding and structural integrity: in [3] TOP-DOWN, the split geode halves are clearly separated with no clipping and all elements rest on y=0, while Candidate A's [3] shows ... ｜ BA: Candidate A's diagnostic views show a valid, grounded 3D scene with the split geode halves resting on y=0 (view [3]), no clipping between shells (view [2]), and a complete rear structure (view [4]). The purple crystal...
- **双向裁判理由（`G4 vs G_novis`）**：AB: Candidate A's scene is a single black cube with minimal detail, failing to represent the required 'Split Giant Amethyst Crystal Outcrop' with geodes, crystals, or ground terrace. In contrast, Candidate B's diagnostic ... ｜ BA: Candidate A's scene is valid and faithful to the brief, featuring two cleaved geode halves with internal violet crystals and a small satellite cluster, grounded on y=0 as shown in [2] FRONT ELEVATION and [3] TOP-DOWN....

#### 失败案例 2：`indoor_diorama_030` — Grand Piano Chamber Salon（室内微缩 (indoor_diorama)）
- **失败类型**：执行退化（G0 可运行→G4 不可运行）；视觉裁判退化（双向输给 G0） ｜ **Guard 兜底**：已触发 `G4+Guard` 确定性回退至 G0，成功拦截执行退化。
- **分数表现**：`G0` 75.4 → `G3` 88.5 → `G_novis` 0.0 → `G4` **0.0**（`G4−G0 = -75.4`，`G4−G_novis = +0.0`）

| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |
|:---:|:---:|:---:|:---:|
| ![indoor_diorama_030 G0](assets/indoor_diorama_030_G0_clean_hero.png) | ![indoor_diorama_030 G3](assets/indoor_diorama_030_G3_clean_hero.png) | ![indoor_diorama_030 G_novis](assets/indoor_diorama_030_G_novis_clean_hero.png) | ![indoor_diorama_030 G4](assets/indoor_diorama_030_G4_clean_hero.png) |
| 75.4/100 · [4-View](assets/indoor_diorama_030_G0_diag_4view.png) · [3D](live_scenes/indoor_diorama_030_G0.html) | 88.5/100 · [4-View](assets/indoor_diorama_030_G3_diag_4view.png) · [3D](live_scenes/indoor_diorama_030_G3.html) | 0.0/100 · [4-View](assets/indoor_diorama_030_G_novis_diag_4view.png) · [3D](live_scenes/indoor_diorama_030_G_novis.html) | 0.0/100 · [4-View](assets/indoor_diorama_030_G4_diag_4view.png) · [3D](live_scenes/indoor_diorama_030_G4.html) |

- **G4 沙盒报错**：`missing ) after argument list; SyntaxError: missing ) after argument list`
- **G4 `<visual_observation>`**：[1] HERO 3/4 shows only a dark brown blob with no piano silhouette, lid, bench, or stand visible — the scene is nearly black. [2] FRONT ELEVATION (+Z) confirms a flat dark block with a small protruding lip at top-right and a sliver at bottom-left, no caster legs, lyre, or bench. [3] TOP-DOWN show...
- **双向裁判理由（`G4 vs G0`）**：AB: Candidate A's renders are entirely failed with JS syntax errors, showing only diagnostic error placeholders. Candidate B's diagnostic 4-view render (Image 4) displays a valid 3D scene with a grounded piano structure o... ｜ BA: Candidate A produces a valid, albeit minimal, 3D scene with a grounded object visible in [1] HERO 3/4, [2] FRONT ELEVATION, and [3] TOP-DOWN, where the object rests on the y=0 grid with no floating or clipping. Candid...
- **双向裁判理由（`G4 vs G_novis`）**：AB: Both Candidate A and Candidate B renders failed with identical JavaScript syntax errors (missing ) after argument list), resulting in non-functional, blank diagnostic placeholders. Neither produced a valid 3D scene, s... ｜ BA: Both Candidate A and Candidate B renders failed with identical JavaScript syntax errors (missing ) after argument list), resulting in non-functional, blank diagnostic placeholders. Neither produced a valid 3D scene, s...

## 五、科学假说（H1 / H2 / H3）诚实判定

| 假说 | 检验内容 | 诚实判定 | 实测量化证据 |
|---|---|---|---|
| **H1** | On-Policy 视觉闭环有效性（G4 > G0, G3） | **Supported（成立）** | G4 的 Exec@1 为 63.3%（G0 16.7% / G3 23.3%），全量 StateProbe 均分 39.13（G0 12.59 / G3 16.88）；双向裁判 G4 vs G0 一致胜率 60.0%（18W/2L, p=0.0004），G4 vs G3 一致胜率 60.0%（18W/2L, p=0.0004）。 |
| **H2** | 真实视觉利用与反视觉忽视因果验证（G4 > G_novis） | **Not Supported（未成立）** | 在严格 1:1 同数据/同超参公平对照（G4 vs G_novis）下，双向裁判 G4 一致胜率 33.3% （10W / 8L / 7T / 5SD，决胜胜率 55.6%，双侧精确二项检验 p=0.8145）；全量 StateProbe 均分 G4=39.13 vs G_novis=48.17（Δ=-9.04）。 |
| **H3** | 抑制修正退化与紧凑 Token 预算 | **Partially Supported（部分成立）** | G4 总退化率 6.7%（执行退化 2 / 裁判退化 2），叠加零成本确定性守卫 G4+Guard 后总退化率降至 0.0%（执行退化 0），对比未微调零样本看图 G3 退化率 0.0%；单场景端到端平均消耗 8,738 Token（其中修复步 6,197 Token，含 1,024 视觉 Token），较 AA-3D 多轮框架（100,000+ Token）保持数量级成本优势（注：面向单轮程序化场景，非等价替代 250 轮复杂资产构建）。 |

> **方法论说明**：本实验用严格 1:1 同数据/同超参重新训练的无图对照组 `G_novis` 替代原计划的灰图分布外消融 `G5`，消除了向视觉微调模型投喂分布外纯灰图造成的输入偏移，从而对 H2 提供了更严格、无分布外混杂的视觉净增益因果检验。

### 5.1 机制诊断：为何 H1 强显著成立而 H2 尚未达统计显著？

将 30 道测试题按初始草稿 `G0` 是否可运行分层拆解，可以直接揭示 `G4` 与 `G_novis` 差距的结构性根因：

| 测试子集 | 题数 | G4 可运行 | G_novis 可运行 | G4 均分 | G_novis 均分 | G4 vs G0 | G_novis vs G0 | G4 vs G_novis |
|---|---:|---:|---:|---:|---:|---|---|---|
| **G0 可运行（输入为真实 3D 四视图）** | 5 | 3/5 | 3/5 | 39.2 | 43.4 | `3W/2L/0T/0SD` | `1W/2L/0T/2SD` | `2W/1L/1T/1SD` |
| **G0 崩溃（输入为红色报错文本图）** | 25 | 13/25 | 15/25 | 39.1 | 49.1 | `15W/0L/10T/0SD` | `16W/0L/9T/0SD` | `8W/7L/6T/4SD` |

- **关键发现**：测试集中 **25/30（83.3%）** 的初始 `G0` 草稿发生语法/运行崩溃（与训练集 173/255 = 67.8% 崩溃修复占比一致），此时 `diag_4view.png` 退化为包含报错栈的红色占位图，与 `StateProbe` 文本信息高度重叠；`G_novis` 无需消耗 1,024 视觉 Token 与 ~250 字 `<visual_observation>` 输出预算，反而在纯代码修崩溃上更紧凑高效。而在 `G0` 可运行且真正看到 3D 渲染图的子集及几何结构主导的 `architecture` 域（`G4` 5/5 全面胜出 `G0` 与 `G_novis`，均分 `63.4 vs 39.9`），多模态视觉输入展现出正向信号。**下一步优化方向**：解耦“Stage-1 纯文本语法修崩溃”与“Stage-2 看真实 3D 四视图做空间/美学精修”，并在高可执行率分布上叠加 GRPO 强化学习，预期可充分释放视觉模态的显著净增益。

---

## 技术附录（Technical Appendix）

### 附录 A：硬件档位、跨家族模型锁与配对/适配器保真审计

- **GPU 硬件档位**：`GPU 0`（RTX 4090，总显存 23.99 GiB / 预检可用 22.06 GiB）→ 锁定档位 `mid_20_37gb`，学生基座 `Qwen/Qwen3-VL-8B-Instruct`（`4-bit NF4`）。
- **跨家族隔离锁**：教师 `deepseek-ai/DeepSeek-V4.1-Flash`（家族 `deepseek`） vs 主裁判 `Qwen/Qwen3-VL-32B-Instruct`（家族 `qwen`），`cross_family_verified = True`。
- **同源草稿 SHA-256 校验**：`all_verified = True` ｜ `v1_source_sha256` 匹配：`{'G3': 30, 'G_novis': 30, 'G4': 30}` ｜ `diag_4view` SHA-256 匹配：`{'G3': 30, 'G4': 30}` ｜ `G_novis` 零图像核验：`30/30`。
- **适配器加载保真（`G_novis`）**：`checks_passed=True`，checkpoint=`outputs/checkpoints/lora_novis/checkpoint-87`，LLM LoRA 层数=`252`，Aligner LoRA 层数=`0`，Aligner 基座精度=`{'torch.bfloat16': 8}`。
- **适配器加载保真（`G4`）**：`checks_passed=True`，checkpoint=`outputs/checkpoints/lora_g4/checkpoint-87`，LLM LoRA 层数=`252`，Aligner LoRA 层数=`8`，Aligner 基座精度=`{'torch.bfloat16': 8}`。

### 附录 B：Wave 2 数据合成漏斗与 6 域分布（含 `6080 → 7680` 长度放宽恢复）

- **序列上限放宽恢复**：将过滤与训练上限由 `6080` 放宽至 `7680`（安全边界 `7600`），在 **零额外学生草稿/零额外教师 API 调用** 的前提下，从原 `147 train / 15 val` 恢复 `+81 train / +12 val` → 最终保留 **228 train + 27 val = 255 条**（净留存率 **85.0%**）。
- **漏斗质量跃迁**：全部 300 份初始草稿中 `v1` 可运行 `98/300`（均分 `20.27`）→ 教师修复后 `v2` 可运行 `281/300`（均分 `75.92`）；双门控保留样本 `v1` 均分 `19.05` → `v2` 均分 **83.54**（崩溃修复 `173` 条 + 双向一致胜出 `82` 条）。

| 领域 | 保留训练条数 (`sft_train`) | 保留验证条数 (`sft_val`) | 合计保留 | 测试集留出题数 |
|---|---:|---:|---:|---:|
| 地标建筑 (architecture) | 41 | 3 | 44 | 5 |
| 室内微缩 (indoor_diorama) | 36 | 4 | 40 | 5 |
| 机械装置 (machines) | 38 | 4 | 42 | 5 |
| 自然景观 (nature) | 39 | 6 | 45 | 5 |
| 太空科幻 (scifi_space) | 33 | 5 | 38 | 5 |
| 交互玩具 (interactive_toys) | 41 | 5 | 46 | 5 |

### 附录 C：`G4` 与 `G_novis` 双模型 `last_round` Loss 掩码校验与 3-Epoch 训练曲线

| 校验项 | Model A (`G4` Visual+Probe) | Model B (`G_novis` Pure-Text) |
|---|---|---|
| 掩码校验总结果 (`passed`) | `True` | `True` |
| `max_length` 上限 / 超限样本数 | `7680` / `0` train, `0` val | `7680` / `0` train, `0` val |
| Train 样本数 / 序列均值 / P99 / Max | `228` / `5598.25` / `6696.8` / `6911` | `228` / `4339.81` / `5455.81` / `5642` |
| Image Tokens (min–max) / 视觉监督泄漏 | `1024–1024` / `0` | `0–0` / `0` |
| Turn-1 阴性对照拦截 (`default` 报错) | `True` | `True` |

**3-Epoch 训练与验证 Loss 对比（严格同数据 228/27、rsLoRA r=16/α=32、lr=1e-4、bs=1×8）**：

| 指标 / Epoch | Model A (`G4`, `freeze_aligner=false`) | Model B (`G_novis`, `freeze_aligner=true`) |
|---|---|---|
| 训练总耗时 (s) | 2409.01 | 1682.14 |
| 峰值显存 (GiB) | 16.326 | 14.619 |
| 最终 Train Loss | 0.48128506506996593 | 0.43804888855451823 |
| 最佳 Eval Loss | 0.42364934 | 0.39896646 |
| 最佳 Checkpoint | `checkpoint-87` | `checkpoint-87` |
| Epoch 1 | train=0.62546 / eval=0.473436 (acc=0.847936) | train=0.568211 / eval=0.444002 (acc=0.855661) |
| Epoch 2 | train=0.436674 / eval=0.427415 (acc=0.861919) | train=0.398921 / eval=0.402202 (acc=0.866217) |
| Epoch 3 | train=0.381722 / eval=0.423649 (acc=0.863347) | train=0.347014 / eval=0.398966 (acc=0.868965) |

### 附录 D：双向换位裁判全明细、StateProbe 五维分项与 6 域分组表现

**D.1 双向换位裁判明细（`Swap-Disagree` 严格保留在总分母 `N` 中，双侧精确二项检验 `scipy.stats.binomtest`）**：

| 对比组 (`Left vs Right`) | N | Left Win | Right Win | Tie | Swap-Disagree | Invalid | 一致胜率 (W/N) | 决胜胜率 (W/(W+L)) | 换位一致率 | 双侧 p 值 | A 位选率 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `G3_vs_G0` | 30 | 2 | 0 | 26 | 2 | 0 | 6.7% | 100.0% | 93.3% | 0.5000 | 28.6% |
| `G_novis_vs_G0` | 30 | 17 | 2 | 9 | 2 | 0 | 56.7% | 89.5% | 93.3% | 0.0007 | 45.2% |
| `G4_vs_G0` | 30 | 18 | 2 | 10 | 0 | 0 | 60.0% | 90.0% | 100.0% | 0.0004 | 50.0% |
| `G4_vs_G_novis` | 30 | 10 | 8 | 7 | 5 | 0 | 33.3% | 55.6% | 83.3% | 0.8145 | 39.1% |
| `G4_vs_G3` | 30 | 18 | 2 | 10 | 0 | 0 | 60.0% | 90.0% | 100.0% | 0.0004 | 50.0% |
| `G4+Guard_vs_G0` | 30 | 16 | 0 | 14 | 0 | 0 | 53.3% | 100.0% | 100.0% | 3.05e-05 | 50.0% |

**D.2 确定性 StateProbe 五维分项均分（全量均值 / 括号内为可运行子集均值）**：

| 组别 | 几何丰富度 (/20) | 接地精度 (/25) | 防穿模 (/20) | 取景覆盖 (/15) | UI 响应 (/20) | 总分 (/100) |
|---|---:|---:|---:|---:|---:|---:|
| **G0** | 3.2 (19.2) | 4.0 (24.0) | 2.5 (14.7) | 1.5 (8.8) | 1.5 (8.8) | **12.59** (75.53) |
| **G3** | 4.4 (19.0) | 5.0 (21.4) | 3.4 (14.5) | 2.0 (8.4) | 2.1 (9.0) | **16.88** (72.35) |
| **G_novis** | 11.6 (19.2) | 14.3 (23.9) | 9.5 (15.8) | 5.5 (9.1) | 7.3 (12.2) | **48.17** (80.28) |
| **G4** | 10.6 (19.9) | 8.8 (16.5) | 8.5 (16.0) | 4.0 (7.5) | 7.2 (13.4) | **39.13** (73.37) |
| **G4+Guard** | 11.9 (19.8) | 10.3 (17.2) | 9.6 (16.0) | 4.9 (8.2) | 7.8 (13.0) | **44.51** (74.19) |

**D.3 六大场景领域全量 StateProbe 均分与可运行率明细**：

| 领域 (测试题数) | G0 均分 (Run) | G3 均分 (Run) | G_novis 均分 (Run) | G4 均分 (Run) | G4 − G0 | G4 − G_novis |
|---|---:|---:|---:|---:|---:|---:|
| 地标建筑 (architecture) (5) | 27.4 (2/5) | 34.4 (3/5) | 39.9 (3/5) | **63.4** (5/5) | +35.9 | +23.5 |
| 室内微缩 (indoor_diorama) (5) | 15.1 (1/5) | 17.7 (1/5) | 32.9 (2/5) | **17.2** (1/5) | +2.1 | -15.8 |
| 机械装置 (machines) (5) | 0.0 (0/5) | 0.0 (0/5) | 47.7 (3/5) | **15.8** (1/5) | +15.8 | -32.0 |
| 自然景观 (nature) (5) | 17.2 (1/5) | 17.2 (1/5) | 80.9 (5/5) | **70.2** (4/5) | +53.0 | -10.8 |
| 太空科幻 (scifi_space) (5) | 0.0 (0/5) | 0.0 (0/5) | 31.8 (2/5) | **33.8** (3/5) | +33.8 | +2.0 |
| 交互玩具 (interactive_toys) (5) | 15.8 (1/5) | 32.0 (2/5) | 55.8 (3/5) | **34.5** (2/5) | +18.7 | -21.3 |

### 附录 E：1:1 真实 API 计费台账（直接核算自 `outputs/api_usage_ledger.jsonl`）

**E.1 按实验阶段核算**：

| 阶段 (`phase`) | 成功调用 | 失败调用 | Prompt Tokens | Completion Tokens | Total Tokens | 预估花费 (RMB) |
|---|---:|---:|---:|---:|---:|---:|
| `eval_main_judge` | 300 | 0 | 1,344,500 | 32,770 | 1,377,270 | ¥1.5936 |
| `gate2_judge` | 166 | 0 | 722,950 | 24,442 | 747,392 | ¥0.8864 |
| `preflight` | 4 | 0 | 394 | 89 | 483 | ¥0.0010 |
| `teacher_refine` | 486 | 0 | 2,052,229 | 1,080,464 | 3,132,693 | ¥13.8286 |
| **合计（台账共 956 条记录）** | **956** | **0** | **4,120,073** | **1,137,765** | **5,257,838** | **¥16.3097** |

**E.2 按调用模型核算**：

| 模型 (`model`) | 成功调用 | 失败调用 | Prompt Tokens | Completion Tokens | Total Tokens | 预估花费 (RMB) |
|---|---:|---:|---:|---:|---:|---:|
| `Qwen/Qwen3-VL-32B-Instruct` | 467 | 0 | 2,067,559 | 57,227 | 2,124,786 | ¥2.4802 |
| `_models_list` | 1 | 0 | 0 | 0 | 0 | ¥0.0000 |
| `deepseek-ai/DeepSeek-V4.1-Flash` | 487 | 0 | 2,052,451 | 1,080,477 | 3,132,928 | ¥13.8292 |
| `zai-org/GLM-5.3-Flash` | 1 | 0 | 63 | 61 | 124 | ¥0.0003 |

> **预算合规核验**：本微调实验实际核算费用 **¥16.3097 RMB**（占 ¥25.00 预算软上限的 **65.2%**），对应 `outputs/api_usage_ledger.jsonl` 前 956 行（第 956 行 `cumulative_cost_rmb = ¥16.3097`；后续 `harness_exp/` 实验另行追加 349 行，累计至 ¥19.2191）。
