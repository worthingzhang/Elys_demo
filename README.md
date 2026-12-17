# Elys_demo

一个围绕 Three.js 场景生成的小实验：测试在建模过程中引入**分步增量构建 + 实时渲染画面反馈**，能否改善多模态模型的 3D 场景生成效果。

![三种做法成品对比](docs/images/main_comparison.png)

## 核心组合与实验设置

在 18 个程序化 3D 场景（覆盖建筑、室内、机械、自然、科幻、互动玩具 6 类）上，对未微调的 `Qwen3-VL-8B`（本地）和 `Qwen3-VL-32B` 对比三种做法：

- **A. 单次生成**：一次性输出完整 Three.js 代码。
- **B. 3 步增量（无图）**：按“骨架 → 装配 → 细节与交互”分 3 层追加代码，不重写前一层，每步附带中性物体坐标清单；单步报错或黑屏最多重试 1 次，失败则自动回滚该层。
- **C. 3 步增量（看图）**：与 B 共享第 1 步骨架、坐标清单与回滚机制，第 2、3 步额外输入当前最新四视图渲染图（主视 / 正视 / 带网格俯视 / 背视）。

仓库根目录同时保留了前期 8B QLoRA 微调对照实验（30 题，对比看图微调 `G4` 与同数据无图微调 `G_novis`）。

## 核心结果

| 模型 | 做法 | 可正常渲染 | 探针均分 (0–100) | 单层回滚率 | 盲评结果 (DeepSeek 双向换位, N=18) |
|---|---|---:|---:|---:|---|
| Qwen3-VL-8B | A 单次生成 | 2 / 18 | 9.2 | — | 基线 |
| Qwen3-VL-8B | B 3步无图 | 18 / 18 | 66.4 | 16.7% (9/54) | vs A: 12 胜 0 负 |
| Qwen3-VL-8B | C 3步看图 | 18 / 18 | 62.8 | 7.4% (4/54) | vs A: 7 胜 1 负；vs B: 6 胜 5 负 |
| Qwen3-VL-32B | A 单次生成 | 12 / 18 | 42.4 | — | 基线 |
| Qwen3-VL-32B | B 3步无图 | 18 / 18 | 67.6 | 9.3% (5/54) | vs A: 13 胜 2 负 |
| Qwen3-VL-32B | C 3步看图 | 18 / 18 | 69.7 | 5.6% (3/54) | vs A: 14 胜 3 负；vs B: 7 胜 6 负 |

- **分步追加 + 回滚**带来了最主要的可运行率与完整度提升（8B 由 `2/18` 升至 `18/18`）。
- **加入四视图反馈**使两个尺寸的单层回滚率均下降约一半，但在 18 题整体盲评上 `C` 与 `B` 接近打平（双向盲评中左右顺序对调两次结论一致才计胜负，其余为平局或换位不一致）。

## 目录结构

```text
├── harness_exp/                # 零训练 3 步增量实验（主实验）
│   ├── sandbox_layered/        # 3 层增量渲染沙盒、中性坐标清单与回滚机制
│   ├── scripts/                # 实验编排、评测与画廊生成脚本
│   ├── outputs/                # 汇总指标与盲评记录
│   └── report/                 # 实验报告与离线 3D 对比画廊（108 个可交互场景）
├── sandbox/                    # 基础离线 Three.js 渲染沙盒（内置本地 Three.js）
├── src/                        # 公共模块（API 封装、确定性探针、本地推理、提示词）
├── scripts/                    # 前期 8B QLoRA 微调与评测脚本（00–06）
├── configs/                    # 实验配置与模型记录
├── data/                       # 180 道 6 域分层 3D 场景题库（135 训练 / 15 验证 / 30 测试）
├── outputs/report/             # 前期微调实验报告与离线 3D 对比画廊
├── docs/images/                # README 展示图
└── requirements.txt            # Python 依赖
```

## 查看离线 3D 对比画廊

所有评测场景已打包为离线网页，启动本地静态服务即可在浏览器中查看对比并拖拽交互 3D 场景：

```bash
# 3 步增量实验画廊（支持切换 8B / 32B 与查看 C 组三步演进）
cd harness_exp/report && python3 -m http.server 8001
# 打开 http://localhost:8001/harness_gallery.html

# 前期微调实验画廊
cd outputs/report && python3 -m http.server 8000
# 打开 http://localhost:8000/eval_gallery.html
```

详细记录见 [harness_exp/report/harness_report.md](harness_exp/report/harness_report.md) 与 [outputs/report/experiment_report.md](outputs/report/experiment_report.md)。
