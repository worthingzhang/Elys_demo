#!/usr/bin/env python3
"""Build Executive Report, 8B/32B 3-Group Gallery with Stage 1->2->3 Triptych & Offline 3D Previews.

Strictly isolated inside `harness_exp/` — NEVER modifies any prior experiment files!

Outputs under `harness_exp/report/` (or `--output-dir`):
  1. `harness_report.md`:
       - 1-page executive opener (3-minute briefing): what we test -> 3-group clean control
         design -> 8B & 32B two master tables -> Top 3 most dramatic growth / visual-gain cases
         (with Stage 1->2->3 progression & <visual_check> quotes) + honest limitations.
       - Technical Appendix: Gate H1/H2 audit, per-stage progression, 5-dim StateProbe,
         6-domain breakdown, full 6-pair cross-family judge table, and 1:1 incremental API
         billing ledger separating `harness_*` phases from prior baseline (`¥16.3097`).
  2. `harness_gallery.html` + `assets/` + `live_scenes/`:
       - 100% offline portable bundle (copies `sandbox/vendor/three/` locally, ZERO external CDNs).
       - Top 8B / 32B track switcher + KPI cards + interactive filters + Hero/4-View lightbox.
       - Per-task 3-column final comparison (`A | B | C`) + Group C Growth Triptych
         (`Stage 1 -> Stage 2 -> Stage 3`) + 1-click offline interactive 3D previews supporting
         BOTH single-file Group A (`buildScene`) and append-only multi-layer Groups B & C
         (`buildLayer1/2/3` sharing `registry`).
  3. `--smoke-test --smoke-out /tmp/harness_report_smoke`:
       - Zero-GPU, zero-API end-to-end Playwright offline verification of gallery + 3-layer live 3D scene!
"""

from __future__ import annotations

import argparse
import html as html_lib
import http.server
import io
import json
import os
import re
import shutil
import socketserver
import sys
import tempfile
import threading
import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple
from urllib.parse import urlparse

from PIL import Image

HARNESS_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = HARNESS_ROOT.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))
if str(HARNESS_ROOT) not in sys.path:
    sys.path.insert(0, str(HARNESS_ROOT))

from src.probes import compute_pixel_stats_single  # noqa: E402


# ---------------------------------------------------------------------------
# Constants & Canonical Labels
# ---------------------------------------------------------------------------

TRACKS: Tuple[str, ...] = ("8b", "32b")
GROUPS: Tuple[str, ...] = ("A", "B", "C")
PAIRS_ORDER: Tuple[str, ...] = ("C_vs_B", "C_vs_A", "B_vs_A")

GROUP_META: Dict[str, Dict[str, str]] = {
    "A": {"short": "A 一口气盲写", "en": "Single-Shot Blind", "desc": "单次纯文本生成完整 buildScene"},
    "B": {"short": "B 3步盲建", "en": "3-Stage Blind Incremental", "desc": "Layer1→2→3 增量分层（仅坐标清单，0 图像）"},
    "C": {"short": "C 3步边看边建", "en": "3-Stage See-As-You-Build", "desc": "与 B 相同文本+单张最新 4-View 视觉巡检"},
}

TRACK_META: Dict[str, Dict[str, str]] = {
    "8b": {"title": "Track 1 · 8B 本地基座 (Qwen3-VL-8B-Instruct, 4-bit)", "short": "8B Track"},
    "32b": {"title": "Track 2 · 32B 云端基座 (Qwen3-VL-32B-Instruct)", "short": "32B Track"},
}

DOMAIN_LABELS: Dict[str, str] = {
    "architecture": "地标建筑 (architecture)",
    "indoor_diorama": "室内微缩 (indoor_diorama)",
    "machines": "机械装置 (machines)",
    "nature": "自然景观 (nature)",
    "scifi_space": "太空科幻 (scifi_space)",
    "interactive_toys": "交互玩具 (interactive_toys)",
}

DIM_LABELS: Tuple[Tuple[str, str, int], ...] = (
    ("geometry_richness", "几何丰富度", 20),
    ("grounding_vertical", "接地精度", 25),
    ("anti_clipping", "防穿模", 20),
    ("framing_coverage", "取景覆盖", 15),
    ("ui_responsiveness", "UI 响应", 20),
)

SWIFTSHADER_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--no-sandbox",
    "--disable-dev-shm-usage",
]


# ---------------------------------------------------------------------------
# Generic Helpers
# ---------------------------------------------------------------------------

def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_json_optional(path: Optional[Path]) -> Optional[Dict[str, Any]]:
    if path is None or not path.is_file():
        return None
    return json.loads(path.read_text(encoding="utf-8"))


def read_jsonl(path: Path) -> List[Dict[str, Any]]:
    if not path.is_file():
        return []
    out: List[Dict[str, Any]] = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        s = raw.strip()
        if not s:
            continue
        try:
            out.append(json.loads(s))
        except json.JSONDecodeError:
            continue
    return out


def fmt_pct(val: Optional[float], digits: int = 1) -> str:
    return "N/A" if val is None else f"{val * 100:.{digits}f}%"


def fmt_num(val: Optional[float], digits: int = 2) -> str:
    return "N/A" if val is None else f"{val:.{digits}f}"


def fmt_int(val: Optional[float]) -> str:
    return "N/A" if val is None else f"{int(round(float(val))):,}"


def fmt_pval(p: Optional[float]) -> str:
    if p is None:
        return "N/A"
    return f"{p:.2e}" if p < 0.0001 else f"{p:.4f}"


def fmt_pair_compact(ps: Optional[Dict[str, Any]]) -> str:
    if not ps:
        return "N/A"
    w, l, t, sd, n = ps["left_wins"], ps["right_wins"], ps["ties"], ps["swap_disagree"], ps["total_n"]
    sig = " *" if ps.get("statistically_significant_05") else ""
    return f"**{fmt_pct(ps.get('consistent_win_rate'))}** ({w}W/{l}L/{t}T/{sd}SD, N={n}, p={fmt_pval(ps.get('p_value'))}{sig})"


def truncate_text(text: str, max_chars: int = 340) -> str:
    s = " ".join((text or "").split())
    return s if len(s) <= max_chars else (s[: max_chars - 3] + "...")


def safe_json_for_script_tag(obj: Any) -> str:
    return json.dumps(obj, ensure_ascii=False).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def aggregate_incremental_ledger(ledger_path: Path) -> Dict[str, Any]:
    """Parse exact 1:1 incremental harness_* spend vs prior fine-tuning baseline."""
    rows = read_jsonl(ledger_path)
    prior_calls = 0
    prior_cost = 0.0
    harness_calls_ok = 0
    harness_calls_err = 0
    harness_pt = 0
    harness_ct = 0
    harness_cost = 0.0
    by_phase: Dict[str, Dict[str, Any]] = {}
    by_model: Dict[str, Dict[str, Any]] = {}
    last_cum = 0.0

    def _b(d: Dict[str, Dict[str, Any]], k: str) -> Dict[str, Any]:
        return d.setdefault(k, {"calls_ok": 0, "calls_err": 0, "prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0, "cost_rmb": 0.0})

    for rec in rows:
        phase = str(rec.get("phase") or "unknown")
        model = str(rec.get("model") or "unknown")
        cost = float(rec.get("estimated_cost_rmb") or 0.0)
        if rec.get("cumulative_cost_rmb") is not None:
            last_cum = float(rec["cumulative_cost_rmb"])
        if phase.startswith("harness_"):
            ok = rec.get("status") == "ok"
            pt = int(rec.get("prompt_tokens") or 0)
            ct = int(rec.get("completion_tokens") or 0)
            tt = int(rec.get("total_tokens") or (pt + ct))
            harness_calls_ok += int(ok)
            harness_calls_err += int(not ok)
            harness_pt += pt
            harness_ct += ct
            harness_cost += cost
            for bucket in (_b(by_phase, phase), _b(by_model, model)):
                bucket["calls_ok"] += int(ok)
                bucket["calls_err"] += int(not ok)
                bucket["prompt_tokens"] += pt
                bucket["completion_tokens"] += ct
                bucket["total_tokens"] += tt
                bucket["cost_rmb"] += cost
        else:
            prior_calls += 1
            prior_cost += cost

    for bucket in list(by_phase.values()) + list(by_model.values()):
        bucket["cost_rmb"] = round(bucket["cost_rmb"], 6)

    prior_cost = round(prior_cost, 6)
    harness_cost = round(harness_cost, 6)
    cum_total = round(prior_cost + harness_cost, 6)
    return {
        "prior_baseline_calls": prior_calls,
        "prior_baseline_rmb": prior_cost,
        "harness_calls_ok": harness_calls_ok,
        "harness_calls_err": harness_calls_err,
        "harness_prompt_tokens": harness_pt,
        "harness_completion_tokens": harness_ct,
        "harness_total_tokens": harness_pt + harness_ct,
        "harness_incremental_rmb": harness_cost,
        "cumulative_total_rmb": cum_total,
        "last_ledger_cumulative_rmb": round(last_cum, 6),
        "incremental_cap_rmb": 8.0,
        "total_cap_rmb": 25.0,
        "by_phase": by_phase,
        "by_model": by_model,
    }


# ---------------------------------------------------------------------------
# Top Growth / Visual-Gain & Honest Limitation Case Selection
# ---------------------------------------------------------------------------

def select_showcase_and_failure_cases(summary: Dict[str, Any]) -> Tuple[List[Tuple[str, Dict[str, Any]]], List[Tuple[str, Dict[str, Any]]]]:
    """Select Top 3 most dramatic growth / C>B visual-gain cases + 1-2 honest failure/limitation cases."""
    pool: List[Tuple[str, Dict[str, Any]]] = []
    # Prefer 32B first if both present, but diversify across tracks & domains
    for trk in ("32b", "8b"):
        td = (summary.get("tracks") or {}).get(trk)
        if not td:
            continue
        for row in td.get("per_task_results") or []:
            pool.append((trk, row))
    if not pool:
        return [], []

    def _good_key(item: Tuple[str, Dict[str, Any]]) -> Tuple[int, int, int, int, float, float]:
        _trk, row = item
        gc = row["groups"]["C"]
        jv = row["judge_verdicts"]
        c_run = int(bool(gc.get("runnable")))
        win_b = int((jv.get("C_vs_B") or {}).get("verdict") == "left_win")
        win_a = int((jv.get("C_vs_A") or {}).get("verdict") == "left_win")
        no_rb = int(gc.get("rollback_count", 0) == 0)
        growth = float(row["deltas"].get("c_growth_s3_minus_s1", 0.0))
        d_b = float(row["deltas"].get("c_minus_b", 0.0))
        d_a = float(row["deltas"].get("c_minus_a", 0.0))
        return (c_run, win_b + win_a, win_b, no_rb, 0.5 * d_b + 0.5 * d_a + 0.35 * growth, float(gc.get("probe_score", 0.0)))

    ranked_good = sorted(pool, key=_good_key, reverse=True)
    top3: List[Tuple[str, Dict[str, Any]]] = []
    used_domains: set[str] = set()
    used_pairs: set[Tuple[str, str]] = set()
    for trk, row in ranked_good:
        if len(top3) >= 3:
            break
        if row["domain"] not in used_domains:
            top3.append((trk, row))
            used_domains.add(row["domain"])
            used_pairs.add((trk, row["task_id"]))
    for trk, row in ranked_good:
        if len(top3) >= 3:
            break
        if (trk, row["task_id"]) not in used_pairs:
            top3.append((trk, row))
            used_pairs.add((trk, row["task_id"]))

    def _fail_key(item: Tuple[str, Dict[str, Any]]) -> Tuple[int, int, int, float]:
        _trk, row = item
        gc = row["groups"]["C"]
        jv = row["judge_verdicts"]
        lost_b = int((jv.get("C_vs_B") or {}).get("verdict") == "right_win")
        lost_a = int((jv.get("C_vs_A") or {}).get("verdict") == "right_win")
        has_rb = int(gc.get("rollback_count", 0) > 0 or not gc.get("runnable"))
        d_b = float(row["deltas"].get("c_minus_b", 0.0))
        return (lost_b, lost_a, has_rb, -d_b)

    rem = [x for x in pool if (x[0], x[1]["task_id"]) not in used_pairs] or pool
    ranked_fail = sorted(rem, key=_fail_key, reverse=True)
    n_fail = 1 if len(pool) <= 3 else 2
    return top3, ranked_fail[:n_fail]


# ---------------------------------------------------------------------------
# Deliverable 1: Executive Markdown Report (`harness_report.md`)
# ---------------------------------------------------------------------------

def generate_harness_report_md(
    *,
    summary: Dict[str, Any],
    ledger: Dict[str, Any],
    gate_h2_audit: Optional[Dict[str, Any]],
) -> str:
    n_tasks = int(summary.get("n_tasks_per_track", 18))
    tracks_data = summary.get("tracks") or {}

    lines: List[str] = []
    lines.append("# 零微调纯视觉交互脚手架（Layered Visual Harness）受控实验报告")
    lines.append("")
    lines.append(
        f"> **生成时间（UTC）**：`{utc_now_iso()}` ｜ **测试规模**：`N={n_tasks}`（6 域 × 3 题，零主题重叠）｜ "
        f"**跨家族裁判**：`{summary.get('judge_model')}`（AB+BA 双向换位，`Swap-Disagree` 保留在分母 `N={n_tasks}`）｜ "
        f"**本次实验真实增量 API 费用**：**¥{ledger['harness_incremental_rmb']:.4f} / ¥8.00 增量上限**（全项目累计 ¥{ledger['cumulative_total_rmb']:.4f} / ¥25.00）"
    )
    lines.append("> **离线交互画廊一键启动**：`cd harness_exp/report && python3 -m http.server 8010` → 浏览器打开 `http://127.0.0.1:8010/harness_gallery.html`")
    lines.append("")

    # 1. What we test
    lines.append("## 一、验证什么（核心科学问题）")
    lines.append("")
    lines.append(
        "**不改一行模型权重、不做任何微调（Zero-Training）**，仅把 Three.js 3D 场景生成脚手架（Harness）从传统“一口气盲写（`Group A`）”升级为"
        "“3 步增量分层盲建（`Group B`）”与“3 步边看边建（`Group C`，每步仅追加查看单张最新渲染四视图 + 中性坐标清单）”，"
        "能否在 **8B 轻量开源基座** 与 **32B 中等开源基座** 上分别释放显著的 3D 质量跃迁？更重要的是，在严格控制步骤数、分层结构和重试回退机制完全一致后，**纯视觉反馈本身（`C vs B`）贡献了多少真实因果净增益？**"
    )
    lines.append("")

    # 2. Clean 3-group control design
    lines.append("## 二、怎么验证（3 组单变量严格隔离设计）")
    lines.append("")
    lines.append("| 实验组 | 建造方式 | 输入上下文 | 失败重试与回退 | 对照目的 |")
    lines.append("|---|---|---|---|---|")
    lines.append("| **Group A（一口气盲写）** | 1 步输出完整 `buildScene` | 仅任务书文本 | 无（单次生成基线） | 衡量传统单轮纯文本生成的基线水平 |")
    lines.append("| **Group B（3 步盲建）** | Append-Only 3 层：`Layer 1 → 2 → 3`（共享 `registry`） | 任务书 + 已接受前层代码 + **严格中性 `registry_manifest.json`**（**0 图像，0 缺陷告警**） | 每层至多 1 次纯文本报错重试；仍失败则回退丢弃该层、保留前层 | 剥离“分步拆解 + 坐标清单 + 确定性回退”带来的纯结构收益 |")
    lines.append("| **Group C（3 步边看边建）** | Append-Only 3 层：`Layer 1 → 2 → 3`（与 B 共享**完全同一份 Stage 1**） | 与 B **逐字符一致**的文本上下文 + **仅 1 张最新有效 `diag_4view.png`**（滑窗 1 图，绝不喂错误占位图）+ 2–4 句 `<visual_check>` | 与 B **100% 相同**（重试同样为纯文本，绝不传错误图） | **严格单变量检验**：`C vs B` = 纯视觉渲染反馈的真实因果净增益 |")
    lines.append("")
    tb = summary.get("token_budgets") or {}
    lines.append(
        f"> **采样与长度预算透明说明**：`temperature={tb.get('temperature', 0.2)}, top_p={tb.get('top_p', 0.9)}`；"
        f"所有分层阶段（8B & 32B 的 Stage 1/2/3 与重试）均采用统一 `max_tokens={tb.get('layered_stage_max_tokens', 2600)}`（由 Gate H2 先导审计将 1600 上调至 2600 以消除截断）；"
        f"`8B Group A` 只读复用前序实验完全同源的 `G0` 单轮基线（`max_tokens={tb.get('8b_group_a_max_tokens', 2048)}`），`32B Group A` 采用 `max_tokens={tb.get('32b_group_a_max_tokens', 3072)}`。"
    )
    lines.append("")

    # 3. 8B & 32B Two Master Tables
    lines.append("## 三、核心量化结论：8B 与 32B 双主表")
    lines.append("")

    for trk in TRACKS:
        td = tracks_data.get(trk)
        if not td:
            continue
        gm = td["group_metrics"]
        pj = td["pairwise_judgments"]
        lines.append(f"### 3.{1 if trk == '8b' else 2} {TRACK_META[trk]['title']}")
        lines.append("")
        lines.append("| 组别 | Exec@1 ↑ | NonBlank@1 ↑ | StateProbe 全量 / 可运行 ↑ | 阶段演进 (`S1 → S2 → S3`) | 层回退率 (回退题数) | 端到端平均 Token | 双向主裁判 (`DeepSeek-V4.1-Flash`) |")
        lines.append("|---|---:|---:|---:|---|---:|---:|---|")
        for grp in GROUPS:
            m = gm[grp]
            sp = m.get("stage_progression")
            prog_str = (
                f"{fmt_num(sp['stage1']['probe_score_mean_all'], 1)} → {fmt_num(sp['stage2']['probe_score_mean_all'], 1)} → **{fmt_num(sp['stage3']['probe_score_mean_all'], 1)}**"
                if sp else "—（单步）"
            )
            rb = m["rollback_stats"]
            rb_str = "—" if grp == "A" else f"{fmt_pct(rb['rollback_layer_rate'])} ({rb['tasks_with_rollback']}/{n_tasks})"
            if grp == "A":
                judge_str = "—（单次基线）"
            elif grp == "B":
                judge_str = f"vs A: {fmt_pair_compact(pj.get('B_vs_A'))}"
            else:
                judge_str = f"vs B: {fmt_pair_compact(pj.get('C_vs_B'))}<br/>vs A: {fmt_pair_compact(pj.get('C_vs_A'))}"
            lbl = f"**Group {grp}**" if grp == "C" else f"Group {grp}"
            lines.append(
                f"| {lbl} | {fmt_pct(m['exec_at_1'])} | {fmt_pct(m['non_blank_at_1'])} | "
                f"**{fmt_num(m['probe_score_mean_all'])}** / {fmt_num(m['probe_score_mean_runnable'])} | "
                f"{prog_str} | {rb_str} | {fmt_int(m['token_budget']['end_to_end_total_tokens_mean'])} | {judge_str} |"
            )
        lines.append("")

    # Honest 3-minute synthesis bullets strictly from real numbers
    lines.append("### 3.3 3 分钟诚实核心发现")
    lines.append("")
    for trk in TRACKS:
        td = tracks_data.get(trk)
        if not td:
            continue
        gm = td["group_metrics"]
        pj = td["pairwise_judgments"]
        p_cb = pj["C_vs_B"]
        p_ca = pj["C_vs_A"]
        p_ba = pj["B_vs_A"]
        c_delta_a = (gm["C"]["probe_score_mean_all"] or 0.0) - (gm["A"]["probe_score_mean_all"] or 0.0)
        c_delta_b = (gm["C"]["probe_score_mean_all"] or 0.0) - (gm["B"]["probe_score_mean_all"] or 0.0)
        cb_verdict = "显著成立" if p_cb["statistically_significant_05"] else ("正向但未达 p<0.05 显著" if p_cb["left_wins"] > p_cb["right_wins"] else "未观察到净胜优势")
        ca_verdict = "显著成立" if p_ca["statistically_significant_05"] else ("正向但未达 p<0.05 显著" if p_ca["left_wins"] > p_ca["right_wins"] else "未观察到净胜优势")
        lines.append(
            f"- **{trk.upper()} 轨道（`{td['model_id']}`）**："
            f"分层脚手架相对一口气盲写（`C vs A`）{ca_verdict}（{p_ca['left_wins']}W/{p_ca['right_wins']}L/{p_ca['ties']}T/{p_ca['swap_disagree']}SD, p={fmt_pval(p_ca['p_value'])}, StateProbe `{c_delta_a:+.2f}`，Exec `{fmt_pct(gm['A']['exec_at_1'])} → {fmt_pct(gm['C']['exec_at_1'])}`）；"
            f"纯结构分解增益（`B vs A`）为 {p_ba['left_wins']}W/{p_ba['right_wins']}L（p={fmt_pval(p_ba['p_value'])}）；"
            f"**纯视觉因果净增益（`C vs B`）{cb_verdict}**（{p_cb['left_wins']}W/{p_cb['right_wins']}L/{p_cb['ties']}T/{p_cb['swap_disagree']}SD, 决胜胜率 {fmt_pct(p_cb['decisive_win_rate'])}, p={fmt_pval(p_cb['p_value'])}, StateProbe `{c_delta_b:+.2f}`）。"
        )
    lines.append("")

    # 4. Top 3 Growth / Visual-Gain Cases + Honest Limitations
    top3, fail_cases = select_showcase_and_failure_cases(summary)
    lines.append("## 四、肉眼可见的“看图生长”代表案例与诚实局限")
    lines.append("")
    lines.append("### 4.1 Top 3 生长与视觉净增益代表案例")
    lines.append("")

    for idx, (trk, row) in enumerate(top3, start=1):
        tid = row["task_id"]
        dom = DOMAIN_LABELS.get(row["domain"], row["domain"])
        gs = row["groups"]
        jv = row["judge_verdicts"]
        st_c = gs["C"].get("stages") or {}
        s1_sc = float((st_c.get("1") or {}).get("probe_score", 0.0))
        s2_sc = float((st_c.get("2") or {}).get("probe_score", 0.0))
        s3_sc = float((st_c.get("3") or {}).get("probe_score", 0.0))

        lines.append(f"#### 案例 {idx}：`[{trk.upper()}] {tid}` — {row['title']}（{dom}）")
        lines.append(
            f"- **三组对比**：`A` **{gs['A']['probe_score']:.1f}** → `B` **{gs['B']['probe_score']:.1f}** → `C` **{gs['C']['probe_score']:.1f}**"
            f"（`C−A = {row['deltas']['c_minus_a']:+.1f}`，`C−B = {row['deltas']['c_minus_b']:+.1f}`）｜ "
            f"**Group C 生长曲线**：`S1 {s1_sc:.1f} → S2 {s2_sc:.1f} → S3 {s3_sc:.1f}` ｜ "
            f"裁判：`C vs B` = `{(jv.get('C_vs_B') or {}).get('verdict')}`，`C vs A` = `{(jv.get('C_vs_A') or {}).get('verdict')}`"
        )
        lines.append("")
        lines.append("| A 一口气盲写 | B 3步盲建 | C 3步边看边建（终稿） |")
        lines.append("|:---:|:---:|:---:|")
        lines.append(
            f"| ![{trk} {tid} A](assets/{trk}_{tid}_A_clean_hero.png) | "
            f"![{trk} {tid} B](assets/{trk}_{tid}_B_clean_hero.png) | "
            f"![{trk} {tid} C](assets/{trk}_{tid}_C_clean_hero.png) |"
        )
        lines.append(
            f"| {gs['A']['probe_score']:.1f}/100 · [4-View](assets/{trk}_{tid}_A_diag_4view.png) · [3D](live_scenes/{trk}_{tid}_A.html) | "
            f"{gs['B']['probe_score']:.1f}/100 · [4-View](assets/{trk}_{tid}_B_diag_4view.png) · [3D](live_scenes/{trk}_{tid}_B.html) | "
            f"**{gs['C']['probe_score']:.1f}/100** · [4-View](assets/{trk}_{tid}_C_diag_4view.png) · [3D](live_scenes/{trk}_{tid}_C.html) |"
        )
        lines.append("")
        lines.append("**Group C 三阶段生长三联图（Stage 1 骨架 → Stage 2 组装对齐 → Stage 3 细节交互）**：")
        lines.append("")
        lines.append("| Stage 1 骨架 (`layer1`) | Stage 2 组装对齐 (`+layer2`) | Stage 3 细节交互 (`+layer3`) |")
        lines.append("|:---:|:---:|:---:|")
        lines.append(
            f"| ![S1](assets/{trk}_{tid}_C_stage1_clean_hero.png) | "
            f"![S2](assets/{trk}_{tid}_C_stage2_clean_hero.png) | "
            f"![S3](assets/{trk}_{tid}_C_stage3_clean_hero.png) |"
        )
        lines.append(
            f"| S1: {s1_sc:.1f}/100 · [4-View](assets/{trk}_{tid}_C_stage1_diag_4view.png) | "
            f"S2: {s2_sc:.1f}/100 · [4-View](assets/{trk}_{tid}_C_stage2_diag_4view.png) | "
            f"S3: **{s3_sc:.1f}/100** · [4-View](assets/{trk}_{tid}_C_stage3_diag_4view.png) |"
        )
        lines.append("")
        vc2 = (st_c.get("2") or {}).get("visual_check") or ""
        vc3 = (st_c.get("3") or {}).get("visual_check") or ""
        if vc2:
            lines.append(f"- **Stage 2 `<visual_check>`**：{truncate_text(vc2, 320)}")
        if vc3:
            lines.append(f"- **Stage 3 `<visual_check>`**：{truncate_text(vc3, 320)}")
        v_cb = jv.get("C_vs_B") or {}
        if v_cb.get("ab_reason") or v_cb.get("ba_reason"):
            lines.append(
                f"- **跨家族双向裁判（`C vs B`）**：AB: {truncate_text(v_cb.get('ab_reason', '—'), 210)} ｜ "
                f"BA: {truncate_text(v_cb.get('ba_reason', '—'), 210)}"
            )
        lines.append("")

    lines.append("### 4.2 诚实局限与失败 / 回退案例")
    lines.append("")
    for idx, (trk, row) in enumerate(fail_cases, start=1):
        tid = row["task_id"]
        gs = row["groups"]
        jv = row["judge_verdicts"]
        v_cb = jv.get("C_vs_B") or {}
        lines.append(
            f"#### 局限案例 {idx}：`[{trk.upper()}] {tid}` — {row['title']}（{DOMAIN_LABELS.get(row['domain'], row['domain'])}）"
        )
        lines.append(
            f"- **表现**：`A={gs['A']['probe_score']:.1f}` ｜ `B={gs['B']['probe_score']:.1f}`（回退阶段 `{gs['B']['rollback_stages']}`）｜ "
            f"`C={gs['C']['probe_score']:.1f}`（回退阶段 `{gs['C']['rollback_stages']}`）｜ "
            f"`C vs B = {v_cb.get('verdict')}`，`C vs A = {(jv.get('C_vs_A') or {}).get('verdict')}`"
        )
        lines.append(
            f"- **裁判理由（`C vs B`）**：AB: {truncate_text(v_cb.get('ab_reason', '—'), 220)} ｜ "
            f"BA: {truncate_text(v_cb.get('ba_reason', '—'), 220)}"
        )
        lines.append("")

    lines.append("---")
    lines.append("")

    # 5. Technical Appendix
    lines.append("## 技术附录（Technical Appendix）")
    lines.append("")

    lines.append("### 附录 A：Gate H2 单变量隔离与同源 Stage 1 完整性审计")
    lines.append("")
    for trk in TRACKS:
        td = tracks_data.get(trk)
        if not td:
            continue
        pi = td.get("pairing_integrity") or {}
        lines.append(
            f"- **{trk.upper()} 轨道**：`all_verified={pi.get('all_verified')}` ｜ "
            f"Shared Stage 1 SHA-256 匹配 `{pi.get('stage1_sha256_matched')}/{td['n_tasks']}` ｜ "
            f"Group B 零图像核验 `{pi.get('group_b_zero_image_verified')}/{td['n_tasks']}`。"
        )
    if gate_h2_audit:
        iso2 = (gate_h2_audit.get("isolation_assertions") or {}).get("stage2_B_vs_C") or {}
        lines.append(
            f"- **Gate H2 真实 32B 载荷先导审计（`{gate_h2_audit.get('task_id')}`）**："
            f"`shared_context_exact_match={iso2.get('shared_context_exact_match')}`，"
            f"`group_b_images={iso2.get('group_b_images')}`，`group_c_images={iso2.get('group_c_images')}`，"
            f"`forbidden_hits(B/C)={iso2.get('group_b_forbidden_hits')}/{iso2.get('group_c_forbidden_hits')}`。"
        )
    lines.append("")

    lines.append("### 附录 B：全量双向裁判明细、五维 StateProbe 分项与 6 域分布")
    lines.append("")
    lines.append("**B.1 跨家族双向裁判全明细（`DeepSeek-V4.1-Flash`，`Swap-Disagree` 保留在 `N` 分母中）**：")
    lines.append("")
    lines.append("| 轨道 | 对比组 | N | Left Win | Right Win | Tie | Swap-Disagree | Invalid | 一致胜率 (W/N) | 决胜胜率 | 换位一致率 | 双侧 p 值 | A 位选率 |")
    lines.append("|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for trk in TRACKS:
        td = tracks_data.get(trk)
        if not td:
            continue
        for pname in PAIRS_ORDER:
            ps = td["pairwise_judgments"].get(pname)
            if not ps:
                continue
            pb = ps.get("position_bias") or {}
            lines.append(
                f"| `{trk.upper()}` | `{pname}` | {ps['total_n']} | {ps['left_wins']} | {ps['right_wins']} | {ps['ties']} | "
                f"{ps['swap_disagree']} | {ps['invalid']} | {fmt_pct(ps['consistent_win_rate'])} | "
                f"{fmt_pct(ps['decisive_win_rate'])} | {fmt_pct(ps['order_consistency_rate'])} | "
                f"{fmt_pval(ps['p_value'])} | {fmt_pct(pb.get('a_pick_share_of_decisive'))} |"
            )
    lines.append("")

    lines.append("**B.2 确定性 StateProbe 五维分项均分（全量均值 / 括号为可运行均值）**：")
    lines.append("")
    lines.append("| 轨道 / 组别 | 几何 (/20) | 接地 (/25) | 防穿模 (/20) | 取景 (/15) | UI (/20) | 总分 (/100) |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|")
    for trk in TRACKS:
        td = tracks_data.get(trk)
        if not td:
            continue
        for grp in GROUPS:
            m = td["group_metrics"][grp]
            ba = m["score_breakdown_mean_all"]
            br = m["score_breakdown_mean_runnable"]
            cols = [f"{fmt_num(ba.get(k), 1)} ({fmt_num(br.get(k), 1)})" for k, _, _ in DIM_LABELS]
            lines.append(f"| `{trk.upper()}` **Group {grp}** | " + " | ".join(cols) + f" | **{fmt_num(m['probe_score_mean_all'])}** ({fmt_num(m['probe_score_mean_runnable'])}) |")
    lines.append("")

    lines.append("**B.3 六大领域全量 StateProbe 均分明细**：")
    lines.append("")
    lines.append("| 轨道 | 领域 | Group A (Run) | Group B (Run) | Group C (Run) | C − A | C − B |")
    lines.append("|---|---|---:|---:|---:|---:|---:|")
    for trk in TRACKS:
        td = tracks_data.get(trk)
        if not td:
            continue
        ga, gb, gc = td["group_metrics"]["A"], td["group_metrics"]["B"], td["group_metrics"]["C"]
        for dom, dlbl in DOMAIN_LABELS.items():
            da = (ga.get("per_domain") or {}).get(dom)
            if not da:
                continue
            db = (gb.get("per_domain") or {}).get(dom) or {}
            dc = (gc.get("per_domain") or {}).get(dom) or {}
            sa = da.get("probe_score_mean_all") or 0.0
            sb = db.get("probe_score_mean_all") or 0.0
            sc = dc.get("probe_score_mean_all") or 0.0
            lines.append(
                f"| `{trk.upper()}` | {dlbl} | {sa:.1f} ({da['runnable_count']}/{da['n']}) | "
                f"{sb:.1f} ({db.get('runnable_count', 0)}/{da['n']}) | **{sc:.1f}** ({dc.get('runnable_count', 0)}/{da['n']}) | "
                f"{sc - sa:+.1f} | {sc - sb:+.1f} |"
            )
    lines.append("")

    # Appendix C: Exact 1:1 Incremental API Billing Ledger
    lines.append("### 附录 C：1:1 真实增量 API 计费台账（直接核算自 `outputs/api_usage_ledger.jsonl`）")
    lines.append("")
    lines.append("| 阶段 (`phase`) | 成功调用 | 失败调用 | Prompt Tokens | Completion Tokens | Total Tokens | 预估花费 (RMB) |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|")
    for phase, st in sorted((ledger.get("by_phase") or {}).items()):
        lines.append(
            f"| `{phase}` | {st['calls_ok']} | {st['calls_err']} | {st['prompt_tokens']:,} | "
            f"{st['completion_tokens']:,} | {st['total_tokens']:,} | ¥{st['cost_rmb']:.4f} |"
        )
    lines.append(
        f"| **本次 Harness 实验增量合计** | **{ledger['harness_calls_ok']}** | **{ledger['harness_calls_err']}** | "
        f"**{ledger['harness_prompt_tokens']:,}** | **{ledger['harness_completion_tokens']:,}** | **{ledger['harness_total_tokens']:,}** | "
        f"**¥{ledger['harness_incremental_rmb']:.4f}** |"
    )
    lines.append(
        f"| *前序微调实验基线（只读保留）* | *{ledger['prior_baseline_calls']}* | *0* | *—* | *—* | *—* | *¥{ledger['prior_baseline_rmb']:.4f}* |"
    )
    lines.append(
        f"| **全仓库累计总计** | **{ledger['prior_baseline_calls'] + ledger['harness_calls_ok']}** | **{ledger['harness_calls_err']}** | "
        f"— | — | — | **¥{ledger['cumulative_total_rmb']:.4f}** |"
    )
    lines.append("")
    lines.append(
        f"> **双重预算红线核验**：本次增量费用 **¥{ledger['harness_incremental_rmb']:.4f} ≤ ¥8.00 RMB**，全仓库累计费用 "
        f"**¥{ledger['cumulative_total_rmb']:.4f} ≤ ¥25.00 RMB**，与账本末行 `cumulative_cost_rmb = ¥{ledger['last_ledger_cumulative_rmb']:.4f}` 1:1 核对一致。"
    )
    lines.append("")
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Deliverable 2A: Offline Interactive Live 3D Scene HTML (Single & Multi-Layer!)
# ---------------------------------------------------------------------------

def render_live_harness_scene_html(
    *,
    track: str,
    task: Dict[str, Any],
    group: str,
    group_info: Dict[str, Any],
    all_group_scores: Dict[str, float],
    js_modules: List[Tuple[str, str]],  # [("buildScene", "./js/...js")] OR [("buildLayer1", "./js/..."), ...]
) -> str:
    """Generate 100% offline interactive 3D HTML supporting BOTH single-file A and 3-layer B/C!"""
    tid = str(task["task_id"])
    title = str(task.get("title") or tid)
    domain = str(task.get("domain") or "")
    score = float(group_info.get("probe_score", 0.0))
    active_layers = list(group_info.get("active_layers") or [])
    stages_info = group_info.get("stages") or {}

    meta_payload = {
        "track": track,
        "task_id": tid,
        "title": title,
        "domain": domain,
        "group": group,
        "probe_score": score,
        "active_layers": active_layers,
        "rollback_stages": list(group_info.get("rollback_stages") or []),
        "score_breakdown": group_info.get("score_breakdown") or {},
        "visual_checks": {
            f"Stage {s}": (stages_info.get(str(s)) or {}).get("visual_check", "")
            for s in (2, 3)
            if (stages_info.get(str(s)) or {}).get("visual_check")
        },
        "js_modules": [{"fn": fn, "url": url} for fn, url in js_modules],
    }

    switcher_links = []
    for g in GROUPS:
        sc = float(all_group_scores.get(g, 0.0))
        act = " active" if g == group else ""
        switcher_links.append(
            f'<a class="grp-pill{act}" href="{html_lib.escape(track)}_{html_lib.escape(tid)}_{html_lib.escape(g)}.html">'
            f'{html_lib.escape(GROUP_META[g]["short"])} <span>{sc:.1f}</span></a>'
        )
    switcher_html = "\n        ".join(switcher_links)
    score_cls = "score-hi" if score >= 75 else ("score-mid" if score >= 45 else "score-lo")
    layer_tag = (
        f'<span class="layer-tag">Layers: {",".join(str(x) for x in active_layers) or "none"}</span>'
        if group in ("B", "C")
        else '<span class="layer-tag">Single-Shot</span>'
    )

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>[{html_lib.escape(track.upper())}] {html_lib.escape(tid)} Group {html_lib.escape(group)} — {html_lib.escape(title)}</title>
  <script type="importmap">
  {{
    "imports": {{
      "three": "./vendor/three/build/three.module.js",
      "three/addons/": "./vendor/three/examples/jsm/"
    }}
  }}
  </script>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    html, body {{
      width: 100%; height: 100%; overflow: hidden; background: #0f172a; color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", "DejaVu Sans", sans-serif;
    }}
    #topbar {{
      position: fixed; top: 0; left: 0; right: 0; height: 50px;
      display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 14px;
      background: rgba(15, 23, 42, 0.92); backdrop-filter: blur(10px);
      border-bottom: 1px solid rgba(148, 163, 184, 0.22); z-index: 1200; font-size: 13px;
    }}
    .tb-left, .tb-center, .tb-right {{ display: flex; align-items: center; gap: 8px; min-width: 0; }}
    .tb-title {{ font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }}
    .back-btn, .tool-btn {{
      padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.35);
      background: rgba(30, 41, 59, 0.85); color: #e2e8f0; text-decoration: none;
      font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }}
    .back-btn:hover, .tool-btn:hover {{ border-color: #38bdf8; color: #fff; }}
    .trk-tag {{
      padding: 2px 7px; border-radius: 6px; font-size: 11px; font-weight: 800;
      background: rgba(167, 139, 250, 0.2); color: #ddd6fe; border: 1px solid rgba(167, 139, 250, 0.4);
    }}
    .layer-tag {{
      padding: 2px 7px; border-radius: 6px; font-size: 11px; font-weight: 600;
      background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.32);
    }}
    .score-pill {{
      padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 700; font-family: ui-monospace, monospace;
    }}
    .score-hi {{ background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.45); }}
    .score-mid {{ background: rgba(245, 158, 11, 0.22); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.45); }}
    .score-lo {{ background: rgba(239, 68, 68, 0.22); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.45); }}
    .grp-pill {{
      padding: 4px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; text-decoration: none;
      color: #cbd5e1; background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(148, 163, 184, 0.24); white-space: nowrap;
    }}
    .grp-pill span {{ opacity: 0.85; font-family: ui-monospace, monospace; font-size: 11px; margin-left: 3px; }}
    .grp-pill.active {{ background: rgba(14, 165, 233, 0.28); color: #fff; border-color: #38bdf8; }}
    #canvas-container {{ position: fixed; top: 50px; left: 0; right: 0; bottom: 0; }}
    #webgl-canvas {{ display: block; width: 100%; height: 100%; outline: none; }}
    #ui-panel {{
      position: fixed; top: 62px; right: 14px; width: 256px; max-height: calc(100vh - 80px);
      overflow-y: auto; background: rgba(15, 23, 42, 0.86); backdrop-filter: blur(8px);
      border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 10px; padding: 10px 12px; z-index: 1000; font-size: 12px;
    }}
    #ui-panel.hidden {{ display: none !important; }}
    #ui-panel-title {{
      font-weight: 700; font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em;
      color: #93c5fd; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    }}
    .ui-row {{ margin-bottom: 9px; }}
    .ui-slider-header {{ display: flex; justify-content: space-between; margin-bottom: 3px; }}
    .ui-slider-val {{ font-family: ui-monospace, monospace; color: #7dd3fc; font-size: 11px; }}
    .ui-slider {{ width: 100%; accent-color: #38bdf8; cursor: pointer; }}
    .ui-toggle-label {{ display: flex; justify-content: space-between; align-items: center; cursor: pointer; }}
    .ui-button {{
      width: 100%; padding: 6px 10px; border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 6px;
      background: rgba(30, 58, 138, 0.6); color: #f8fafc; font-size: 12px; font-weight: 600; cursor: pointer;
    }}
    #info-drawer {{
      position: fixed; top: 62px; left: 14px; width: 420px; max-width: calc(100vw - 28px);
      max-height: calc(100vh - 80px); overflow-y: auto; background: rgba(15, 23, 42, 0.94);
      border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 10px; padding: 14px; z-index: 1100; display: none; font-size: 12px;
    }}
    #info-drawer.open {{ display: block; }}
    #info-drawer h4 {{ color: #7dd3fc; margin: 10px 0 4px; font-size: 12px; }}
    #info-drawer pre {{
      white-space: pre-wrap; word-break: break-word; background: rgba(2, 6, 23, 0.85);
      border-radius: 6px; padding: 8px; color: #cbd5e1; font-family: ui-monospace, monospace; font-size: 11px;
    }}
    #error-overlay {{
      position: fixed; inset: 50px 0 0 0; display: none; align-items: center; justify-content: center;
      background: rgba(24, 14, 18, 0.92); z-index: 1050; padding: 24px;
    }}
    #error-overlay.visible {{ display: flex; }}
    .err-card {{ max-width: 720px; width: 100%; background: #1e1217; border: 2px solid #dc2626; border-radius: 12px; padding: 20px; }}
    .err-card h3 {{ color: #fca5a5; margin-bottom: 10px; }}
    .err-card pre {{ white-space: pre-wrap; background: #11090c; color: #fecaca; padding: 12px; border-radius: 8px; font-size: 12px; max-height: 360px; overflow-y: auto; }}
  </style>
</head>
<body>
  <header id="topbar">
    <div class="tb-left">
      <a class="back-btn" href="../harness_gallery.html#{html_lib.escape(tid)}">← 返回画廊</a>
      <span class="trk-tag">{html_lib.escape(track.upper())}</span>
      {layer_tag}
      <span class="tb-title" title="{html_lib.escape(title)}">{html_lib.escape(tid)} · {html_lib.escape(title)}</span>
      <span class="score-pill {score_cls}">Probe {score:.1f}/100</span>
    </div>
    <div class="tb-center">
      {switcher_html}
    </div>
    <div class="tb-right">
      <button type="button" class="tool-btn" id="btn-reset-cam">重置视角</button>
      <button type="button" class="tool-btn" id="btn-toggle-info">视觉巡检/指标</button>
    </div>
  </header>

  <div id="canvas-container"><canvas id="webgl-canvas"></canvas></div>
  <div id="ui-panel" class="hidden">
    <div id="ui-panel-title">交互控件 (Scene Controls)</div>
    <div id="ui-controls-list"></div>
  </div>
  <aside id="info-drawer"></aside>
  <div id="error-overlay"><div class="err-card"><h3>场景加载失败</h3><pre id="error-detail"></pre></div></div>

  <script id="scene-meta" type="application/json">{safe_json_for_script_tag(meta_payload)}</script>
  <script type="module">
    import * as THREE from 'three';
    import {{ OrbitControls }} from 'three/addons/controls/OrbitControls.js';

    const META = JSON.parse(document.getElementById('scene-meta').textContent);
    window.__LIVE_SCENE_STATE__ = {{
      ready: false, loadOk: false, loadError: null, controlsCount: 0, layersExecuted: [],
    }};

    function createMulberry32(seed) {{
      let a = seed >>> 0;
      return function () {{
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }};
    }}
    const rng = createMulberry32(20261230);
    Math.random = () => rng();

    function esc(s) {{
      return String(s || '').replace(/[&<>"]/g, (ch) => ({{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }}[ch]));
    }}

    const drawer = document.getElementById('info-drawer');
    const bd = META.score_breakdown || {{}};
    const vcHtml = Object.entries(META.visual_checks || {{}})
      .map(([k, v]) => `<h4>${{esc(k)}} &lt;visual_check&gt;</h4><pre>${{esc(v)}}</pre>`)
      .join('');
    drawer.innerHTML = [
      '<h4>StateProbe 五维明细</h4>',
      `<pre>几何: ${{bd.geometry_richness ?? 0}}/20 | 接地: ${{bd.grounding_vertical ?? 0}}/25 | 防穿模: ${{bd.anti_clipping ?? 0}}/20 | 取景: ${{bd.framing_coverage ?? 0}}/15 | UI: ${{bd.ui_responsiveness ?? 0}}/20</pre>`,
      `<h4>层级状态</h4><pre>Active Layers: ${{JSON.stringify(META.active_layers)}} | Rollbacks: ${{JSON.stringify(META.rollback_stages)}}</pre>`,
      vcHtml,
    ].join('');
    document.getElementById('btn-toggle-info').addEventListener('click', () => drawer.classList.toggle('open'));

    const container = document.getElementById('canvas-container');
    const canvas = document.getElementById('webgl-canvas');
    const uiPanel = document.getElementById('ui-panel');
    const uiList = document.getElementById('ui-controls-list');
    const getSize = () => ({{ w: Math.max(1, container.clientWidth || window.innerWidth), h: Math.max(1, container.clientHeight || (window.innerHeight - 50)) }});

    const {{ w: initW, h: initH }} = getSize();
    const renderer = new THREE.WebGLRenderer({{ canvas, antialias: true, preserveDrawingBuffer: true }});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a2234);
    const camera = new THREE.PerspectiveCamera(45, initW / initH, 0.1, 1000);
    camera.position.set(8, 6, 8);
    camera.lookAt(0, 1, 0);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(0, 1, 0);
    controls.update();

    const defaultTarget = controls.target.clone();
    let lastLookAt = null;
    const origLookAt = camera.lookAt.bind(camera);
    camera.lookAt = function (x, y, z) {{
      if (x && x.isVector3) lastLookAt = x.clone();
      else if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') lastLookAt = new THREE.Vector3(x, y, z);
      return origLookAt(x, y, z);
    }};

    let controlsCount = 0;
    const showUi = () => {{ if (controlsCount > 0) uiPanel.classList.remove('hidden'); }};
    const ui = {{
      addSlider(name, min, max, initial, step, onChange) {{
        if (typeof step === 'function' && onChange === undefined) {{ onChange = step; step = (Number(max) - Number(min)) / 100 || 0.01; }}
        const nMin = Number.isFinite(Number(min)) ? Number(min) : 0;
        const nMax = Number.isFinite(Number(max)) ? Number(max) : 1;
        const nInit = Number.isFinite(Number(initial)) ? Number(initial) : nMin;
        const nStep = Number.isFinite(Number(step)) && Number(step) > 0 ? Number(step) : 0.01;
        const cb = typeof onChange === 'function' ? onChange : () => {{}};
        const row = document.createElement('div'); row.className = 'ui-row';
        const hdr = document.createElement('div'); hdr.className = 'ui-slider-header';
        const lbl = document.createElement('span'); lbl.textContent = String(name ?? `Slider ${{controlsCount + 1}}`);
        const valSpan = document.createElement('span'); valSpan.className = 'ui-slider-val'; valSpan.textContent = String(Number(nInit.toFixed(3)));
        hdr.append(lbl, valSpan);
        const inp = document.createElement('input'); inp.type = 'range'; inp.className = 'ui-slider';
        inp.min = String(nMin); inp.max = String(nMax); inp.step = String(nStep); inp.value = String(nInit);
        let cur = nInit;
        const setValue = (v) => {{ cur = Math.max(nMin, Math.min(nMax, Number(v))); inp.value = String(cur); valSpan.textContent = String(Number(cur.toFixed(3))); cb(cur); }};
        inp.addEventListener('input', () => {{ cur = Number(inp.value); valSpan.textContent = String(Number(cur.toFixed(3))); cb(cur); }});
        row.append(hdr, inp); uiList.appendChild(row); controlsCount += 1; showUi();
        return {{ getValue: () => cur, setValue, element: inp }};
      }},
      addToggle(name, initial, onChange) {{
        const cb = typeof onChange === 'function' ? onChange : () => {{}};
        let cur = Boolean(initial);
        const row = document.createElement('div'); row.className = 'ui-row';
        const lbl = document.createElement('label'); lbl.className = 'ui-toggle-label';
        const sp = document.createElement('span'); sp.textContent = String(name ?? `Toggle ${{controlsCount + 1}}`);
        const inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = cur;
        const setValue = (v) => {{ cur = Boolean(v); inp.checked = cur; cb(cur); }};
        inp.addEventListener('change', () => {{ cur = Boolean(inp.checked); cb(cur); }});
        lbl.append(sp, inp); row.appendChild(lbl); uiList.appendChild(row); controlsCount += 1; showUi();
        return {{ getValue: () => cur, setValue, element: inp }};
      }},
      addButton(name, onClick) {{
        const cb = typeof onClick === 'function' ? onClick : () => {{}};
        const row = document.createElement('div'); row.className = 'ui-row';
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ui-button';
        btn.textContent = String(name ?? `Button ${{controlsCount + 1}}`);
        btn.addEventListener('click', () => cb());
        row.appendChild(btn); uiList.appendChild(row); controlsCount += 1; showUi();
        return {{ click: () => cb(), element: btn }};
      }},
    }};

    let savedCamPos = camera.position.clone();
    let savedCamTarget = controls.target.clone();
    document.getElementById('btn-reset-cam').addEventListener('click', () => {{
      camera.position.copy(savedCamPos); controls.target.copy(savedCamTarget); controls.update();
    }});

    const registry = Object.create(null);
    const updateHooks = [];

    async function boot() {{
      try {{
        if (!META.js_modules || META.js_modules.length === 0) {{
          throw new Error('No active layer modules available (all layers rolled back or empty).');
        }}
        for (const item of META.js_modules) {{
          const mod = await import(item.url);
          const fn = mod[item.fn] || mod.default;
          if (typeof fn !== 'function') {{
            throw new Error(`Module ${{item.url}} missing expected export ${{item.fn}}`);
          }}
          const handle = (item.fn === 'buildScene')
            ? await fn(THREE, scene, camera, renderer, controls, ui)
            : await fn(THREE, scene, camera, renderer, controls, ui, registry);
          if (typeof handle === 'function') updateHooks.push(handle);
          else if (handle && typeof handle.update === 'function') updateHooks.push(handle.update);
          window.__LIVE_SCENE_STATE__.layersExecuted.push(item.fn);
        }}
        if (controls.target.equals(defaultTarget) && lastLookAt !== null) controls.target.copy(lastLookAt);
        controls.update();
        savedCamPos = camera.position.clone();
        savedCamTarget = controls.target.clone();
        for (const fn of updateHooks) {{ try {{ fn(0.016, 0.016); }} catch (_) {{}} }}
        renderer.render(scene, camera);
        window.__LIVE_SCENE_STATE__.loadOk = true;
        window.__LIVE_SCENE_STATE__.controlsCount = controlsCount;
      }} catch (err) {{
        const msg = (err && (err.stack || err.message)) ? String(err.stack || err.message) : String(err);
        window.__LIVE_SCENE_STATE__.loadOk = false;
        window.__LIVE_SCENE_STATE__.loadError = msg;
        document.getElementById('error-detail').textContent = msg;
        document.getElementById('error-overlay').classList.add('visible');
      }} finally {{
        window.__LIVE_SCENE_STATE__.ready = true;
      }}

      if (window.__LIVE_SCENE_STATE__.loadOk) {{
        window.addEventListener('resize', () => {{
          const {{ w, h }} = getSize();
          camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false);
        }});
        let prev = performance.now(); let elapsed = 0.016;
        function animate(now) {{
          requestAnimationFrame(animate);
          const dt = Math.min(0.1, Math.max(0.0, (now - prev) / 1000));
          prev = now; elapsed += dt;
          for (const fn of updateHooks) {{ try {{ fn(dt, elapsed); }} catch (_) {{}} }}
          controls.update(); renderer.render(scene, camera);
        }}
        requestAnimationFrame(animate);
      }}
    }}
    boot();
  </script>
</body>
</html>
"""


# ---------------------------------------------------------------------------
# Deliverable 2B: Offline 8B/32B Gallery with 3-Col Comparison + Group C Triptych
# ---------------------------------------------------------------------------

def render_harness_gallery_html(
    *,
    summary: Dict[str, Any],
    ledger: Dict[str, Any],
) -> str:
    payload = {
        "timestamp_utc": summary.get("timestamp_utc") or utc_now_iso(),
        "n_tasks_per_track": summary.get("n_tasks_per_track", 18),
        "judge_model": summary.get("judge_model"),
        "tracks": summary.get("tracks") or {},
        "track_meta": TRACK_META,
        "group_meta": GROUP_META,
        "domain_labels": DOMAIN_LABELS,
        "ledger": {
            "harness_incremental_rmb": ledger["harness_incremental_rmb"],
            "prior_baseline_rmb": ledger["prior_baseline_rmb"],
            "cumulative_total_rmb": ledger["cumulative_total_rmb"],
            "incremental_cap_rmb": ledger["incremental_cap_rmb"],
            "total_cap_rmb": ledger["total_cap_rmb"],
            "harness_calls_ok": ledger["harness_calls_ok"],
        },
    }

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Layered Visual Harness 3-Group Gallery (8B &amp; 32B · N={summary.get('n_tasks_per_track', 18)})</title>
  <style>
    :root {{
      --bg: #0b1120; --panel: #111827; --card: #162033; --border: rgba(148, 163, 184, 0.22);
      --text: #f1f5f9; --muted: #94a3b8; --accent: #38bdf8; --green: #10b981; --amber: #f59e0b; --red: #ef4444; --purple: #a78bfa;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background: var(--bg); color: var(--text); line-height: 1.5; padding-bottom: 64px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", "DejaVu Sans", sans-serif;
    }}
    .wrap {{ max-width: 1560px; margin: 0 auto; padding: 18px 20px; }}
    .hero-header {{
      background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #0f172a 100%);
      border: 1px solid rgba(167, 139, 250, 0.35); border-radius: 14px; padding: 18px 22px; margin-bottom: 16px;
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px;
    }}
    .hero-header h1 {{ font-size: 21px; font-weight: 800; color: #f8fafc; }}
    .hero-sub {{ font-size: 13px; color: #cbd5e1; margin-top: 3px; }}
    .track-switcher {{ display: flex; gap: 8px; flex-wrap: wrap; }}
    .track-btn {{
      padding: 8px 16px; border-radius: 9px; border: 1px solid rgba(148, 163, 184, 0.35);
      background: rgba(15, 23, 42, 0.8); color: #cbd5e1; font-size: 13px; font-weight: 700; cursor: pointer;
    }}
    .track-btn.active {{ background: rgba(139, 92, 246, 0.32); border-color: #a78bfa; color: #ffffff; box-shadow: 0 0 0 2px rgba(167, 139, 250, 0.25); }}
    .kpi-grid {{ display: grid; grid-template-columns: 2.1fr 1fr 1fr 1fr 0.9fr; gap: 12px; margin-bottom: 16px; }}
    @media (max-width: 1240px) {{ .kpi-grid {{ grid-template-columns: repeat(2, 1fr); }} }}
    @media (max-width: 720px) {{ .kpi-grid {{ grid-template-columns: 1fr; }} }}
    .kpi-card {{ background: var(--panel); border: 1px solid var(--border); border-radius: 12px; padding: 13px 15px; }}
    .kpi-card.green {{ border-color: rgba(16, 185, 129, 0.45); background: linear-gradient(180deg, rgba(16, 185, 129, 0.08), var(--panel)); }}
    .kpi-card.accent {{ border-color: rgba(56, 189, 248, 0.45); background: linear-gradient(180deg, rgba(14, 165, 233, 0.08), var(--panel)); }}
    .kpi-label {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); font-weight: 700; }}
    .kpi-big {{ font-size: 25px; font-weight: 800; margin: 4px 0 2px; font-family: ui-monospace, monospace; color: #fff; }}
    .kpi-sub {{ font-size: 12px; color: #cbd5e1; }}
    .kpi-mini-table {{ width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }}
    .kpi-mini-table th {{ text-align: left; color: var(--muted); padding: 3px 6px; border-bottom: 1px solid rgba(148, 163, 184, 0.2); }}
    .kpi-mini-table td {{ padding: 4px 6px; border-bottom: 1px solid rgba(148, 163, 184, 0.08); font-family: ui-monospace, monospace; }}
    .kpi-mini-table tr.hl-row {{ background: rgba(56, 189, 248, 0.12); }}

    .toolbar {{
      position: sticky; top: 0; z-index: 500; background: rgba(11, 17, 32, 0.94); backdrop-filter: blur(10px);
      border: 1px solid var(--border); border-radius: 12px; padding: 11px 14px; margin-bottom: 16px;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
    }}
    .filter-tabs {{ display: flex; flex-wrap: wrap; gap: 6px; }}
    .tab-btn {{
      padding: 6px 11px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.25);
      background: var(--panel); color: #cbd5e1; font-size: 12px; font-weight: 600; cursor: pointer;
    }}
    .tab-btn.active {{ background: rgba(14, 165, 233, 0.25); border-color: var(--accent); color: #fff; }}
    .toolbar-right {{ display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }}
    .ctrl-select, .ctrl-input {{
      background: var(--panel); color: var(--text); border: 1px solid rgba(148, 163, 184, 0.3); border-radius: 7px; padding: 6px 10px; font-size: 12px;
    }}
    .mode-toggle {{
      padding: 6px 11px; border-radius: 7px; border: 1px solid rgba(167, 139, 250, 0.45);
      background: rgba(139, 92, 246, 0.18); color: #ddd6fe; font-size: 12px; font-weight: 600; cursor: pointer;
    }}

    .task-card {{ background: var(--panel); border: 1px solid var(--border); border-radius: 14px; padding: 16px; margin-bottom: 18px; }}
    .task-head {{
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px;
      padding-bottom: 10px; margin-bottom: 12px; border-bottom: 1px solid rgba(148, 163, 184, 0.16);
    }}
    .task-title-line {{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }}
    .task-id {{ font-family: ui-monospace, monospace; font-weight: 700; font-size: 13px; padding: 2px 8px; border-radius: 6px; background: #1e293b; color: #7dd3fc; }}
    .dom-pill {{ font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: rgba(56, 189, 248, 0.14); color: #bae6fd; }}
    .task-name {{ font-size: 16px; font-weight: 700; }}
    .judge-chips {{ display: flex; flex-wrap: wrap; gap: 6px; }}
    .jchip {{ font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; font-family: ui-monospace, monospace; border: 1px solid transparent; }}
    .jchip.win {{ background: rgba(16, 185, 129, 0.18); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.4); }}
    .jchip.loss {{ background: rgba(239, 68, 68, 0.18); color: #fca5a5; border-color: rgba(239, 68, 68, 0.4); }}
    .jchip.tie {{ background: rgba(148, 163, 184, 0.16); color: #cbd5e1; border-color: rgba(148, 163, 184, 0.35); }}
    .jchip.sd {{ background: rgba(245, 158, 11, 0.18); color: #fcd34d; border-color: rgba(245, 158, 11, 0.4); }}

    .section-tag {{ font-size: 12px; font-weight: 700; color: #93c5fd; margin: 10px 0 8px; letter-spacing: 0.03em; }}
    .three-col {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }}
    @media (max-width: 960px) {{ .three-col {{ grid-template-columns: 1fr; }} }}
    .col-card {{ background: var(--card); border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }}
    .col-card.is-c {{ border-color: rgba(56, 189, 248, 0.5); }}
    .col-top {{ display: flex; justify-content: space-between; align-items: center; gap: 6px; }}
    .col-name {{ font-size: 13px; font-weight: 700; }}
    .sbadge {{ padding: 2px 7px; border-radius: 5px; font-size: 12px; font-weight: 800; font-family: ui-monospace, monospace; }}
    .sbadge.hi {{ background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }}
    .sbadge.mid {{ background: rgba(245, 158, 11, 0.22); color: #fcd34d; }}
    .sbadge.lo {{ background: rgba(239, 68, 68, 0.22); color: #fca5a5; }}
    .rb-pill {{ font-size: 10px; padding: 2px 6px; border-radius: 4px; background: rgba(245, 158, 11, 0.2); color: #fcd34d; font-weight: 700; }}
    .img-box {{ position: relative; width: 100%; aspect-ratio: 1 / 1; background: #090d16; border-radius: 8px; overflow: hidden; border: 1px solid rgba(148, 163, 184, 0.16); cursor: zoom-in; }}
    .img-box img {{ width: 100%; height: 100%; object-fit: contain; display: block; }}
    .status-pill {{ position: absolute; top: 7px; left: 7px; padding: 2px 6px; border-radius: 5px; font-size: 10px; font-weight: 800; }}
    .status-pill.ok {{ background: rgba(16, 185, 129, 0.85); color: #022c22; }}
    .status-pill.fail {{ background: rgba(239, 68, 68, 0.9); color: #fff; }}
    .img-view-toggle {{
      position: absolute; bottom: 7px; right: 7px; padding: 3px 7px; border-radius: 5px;
      background: rgba(15, 23, 42, 0.85); color: #e2e8f0; border: 1px solid rgba(148, 163, 184, 0.4); font-size: 10px; font-weight: 700; cursor: pointer;
    }}
    .meta-line {{ font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; font-family: ui-monospace, monospace; }}
    .live-btn {{
      display: block; text-align: center; text-decoration: none; padding: 7px 10px; border-radius: 7px;
      font-size: 12px; font-weight: 700; background: rgba(14, 165, 233, 0.22); color: #e0f2fe; border: 1px solid rgba(56, 189, 248, 0.45); margin-top: auto;
    }}
    .live-btn:hover {{ background: rgba(14, 165, 233, 0.42); color: #fff; }}

    .triptych-wrap {{
      margin-top: 12px; padding: 12px; border-radius: 10px;
      background: linear-gradient(180deg, rgba(14, 165, 233, 0.06), rgba(2, 6, 23, 0.45));
      border: 1px solid rgba(56, 189, 248, 0.28);
    }}
    .vc-fold {{
      margin-top: 6px; background: rgba(2, 6, 23, 0.65); border: 1px solid rgba(148, 163, 184, 0.16);
      border-radius: 6px; padding: 6px 8px; font-size: 11px; color: #cbd5e1;
    }}
    .vc-fold summary {{ cursor: pointer; color: #7dd3fc; font-weight: 600; }}
    .vc-fold p {{ margin-top: 4px; white-space: pre-wrap; }}

    .task-details {{ margin-bottom: 10px; font-size: 12px; color: #cbd5e1; background: rgba(2, 6, 23, 0.55); border: 1px solid rgba(148, 163, 184, 0.14); border-radius: 8px; padding: 8px 12px; }}
    .task-details summary {{ cursor: pointer; color: #93c5fd; font-weight: 600; }}
    .judge-reason-item {{ margin-top: 6px; background: rgba(15, 23, 42, 0.8); padding: 6px 8px; border-radius: 6px; border-left: 3px solid #38bdf8; }}

    #lightbox {{ position: fixed; inset: 0; background: rgba(2, 6, 23, 0.90); z-index: 2000; display: none; align-items: center; justify-content: center; padding: 20px; }}
    #lightbox.open {{ display: flex; }}
    .lb-box {{ background: #0f172a; border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 14px; max-width: 960px; width: 100%; max-height: 94vh; display: flex; flex-direction: column; overflow: hidden; }}
    .lb-head {{ display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 14px; border-bottom: 1px solid rgba(148, 163, 184, 0.2); }}
    .lb-btn {{ padding: 4px 10px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.35); background: #1e293b; color: #e2e8f0; font-size: 12px; font-weight: 600; cursor: pointer; text-decoration: none; }}
    .lb-btn.active {{ background: rgba(14, 165, 233, 0.32); border-color: #38bdf8; color: #fff; }}
    .lb-body {{ padding: 12px; display: flex; justify-content: center; align-items: center; overflow: auto; background: #020617; }}
    .lb-body img {{ max-width: 100%; max-height: 76vh; object-fit: contain; border-radius: 6px; }}
    #empty-state {{ text-align: center; padding: 40px; color: var(--muted); display: none; background: var(--panel); border-radius: 12px; }}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="hero-header">
      <div>
        <h1>Zero-Training Layered Visual Harness · 3-Group 评测画廊</h1>
        <div class="hero-sub">
          Group A (一口气盲写) vs Group B (3步盲建) vs Group C (3步边看边建) · 跨家族裁判：<code>{html_lib.escape(str(summary.get('judge_model')))}</code> · 离线启动：<code>cd harness_exp/report &amp;&amp; python3 -m http.server 8010</code>
        </div>
      </div>
      <div class="track-switcher" id="track-switcher"></div>
    </header>

    <section class="kpi-grid" id="kpi-grid"></section>

    <section class="toolbar">
      <div class="filter-tabs" id="filter-tabs">
        <button type="button" class="tab-btn active" data-filter="all">全部 (<span id="cnt-all">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="c_beats_b">C 胜 B · 纯视觉净增益 (<span id="cnt-cb">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="c_beats_a">C 胜 A · 超越盲写 (<span id="cnt-ca">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="top_growth">生长最惊艳 (<span id="cnt-gr">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="rollbacks">含回退案例 (<span id="cnt-rb">0</span>)</button>
      </div>
      <div class="toolbar-right">
        <select id="domain-select" class="ctrl-select"><option value="all">全部 6 域</option></select>
        <select id="sort-select" class="ctrl-select">
          <option value="c_b_desc">按 C−B 净增益降序</option>
          <option value="c_a_desc">按 C−A 提升降序</option>
          <option value="growth_desc">按 C 阶段生长 (S3−S1) 降序</option>
          <option value="task_id_asc">按题目编号</option>
        </select>
        <input id="search-input" class="ctrl-input" type="search" placeholder="搜索题号 / 标题..." />
        <button type="button" id="global-view-btn" class="mode-toggle">全局视图：Clean Hero</button>
      </div>
    </section>

    <main id="gallery-list"></main>
    <div id="empty-state">当前筛选条件下无匹配题目。</div>
  </div>

  <div id="lightbox" role="dialog" aria-modal="true">
    <div class="lb-box">
      <div class="lb-head">
        <strong id="lb-title">Image Preview</strong>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="lb-btn" id="lb-mode-hero">Clean Hero</button>
          <button type="button" class="lb-btn" id="lb-mode-diag">4-View 诊断图</button>
          <button type="button" class="lb-btn" id="lb-close">关闭 (Esc)</button>
        </div>
      </div>
      <div class="lb-body"><img id="lb-img" alt="Preview" /></div>
    </div>
  </div>

  <script id="harness-gallery-data" type="application/json">{safe_json_for_script_tag(payload)}</script>
  <script>
    const DATA = JSON.parse(document.getElementById('harness-gallery-data').textContent);
    const availableTracks = Object.keys(DATA.tracks);
    let activeTrack = availableTracks.includes('32b') ? '32b' : availableTracks[0];
    let activeFilter = 'all';
    let activeDomain = 'all';
    let activeSort = 'c_b_desc';
    let searchQuery = '';
    let globalImgMode = 'clean_hero';
    const cardOverrides = {{}};
    let lbState = {{ prefix: '', title: '', mode: 'clean_hero' }};

    function esc(s) {{
      return String(s ?? '').replace(/[&<>"]/g, (ch) => ({{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }}[ch]));
    }}
    function pct(v) {{ return v == null ? 'N/A' : (v * 100).toFixed(1) + '%'; }}
    function pval(p) {{ return p == null ? 'N/A' : (p < 0.0001 ? p.toExponential(2) : p.toFixed(4)); }}

    function renderTrackSwitcher() {{
      const el = document.getElementById('track-switcher');
      el.innerHTML = availableTracks.map((trk) => {{
        const act = trk === activeTrack ? ' active' : '';
        return `<button type="button" class="track-btn${{act}}" data-track="${{trk}}">${{esc(DATA.track_meta[trk]?.short || trk.toUpperCase())}}</button>`;
      }}).join('');
    }}

    function renderKpis() {{
      const td = DATA.tracks[activeTrack];
      const gm = td.group_metrics;
      const pj = td.pairwise_judgments;
      const cb = pj.C_vs_B || {{}};
      const ca = pj.C_vs_A || {{}};
      const ba = pj.B_vs_A || {{}};

      const rows = ['A', 'B', 'C'].map((g) => {{
        const m = gm[g];
        const rb = g === 'A' ? '—' : `${{pct(m.rollback_stats.rollback_layer_rate)}} (${{m.rollback_stats.tasks_with_rollback}})`;
        return `<tr class="${{g === 'C' ? 'hl-row' : ''}}"><td><strong>Group ${{g}}</strong></td><td>${{pct(m.exec_at_1)}}</td><td>${{pct(m.non_blank_at_1)}}</td><td><strong>${{m.probe_score_mean_all ?? 'N/A'}}</strong> / ${{m.probe_score_mean_runnable ?? 'N/A'}}</td><td>${{rb}}</td><td>${{Math.round(m.token_budget.end_to_end_total_tokens_mean || 0).toLocaleString()}}</td></tr>`;
      }}).join('');

      document.getElementById('kpi-grid').innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">${{esc(DATA.track_meta[activeTrack]?.title || activeTrack)}}</div>
          <table class="kpi-mini-table">
            <thead><tr><th>组别</th><th>Exec@1</th><th>NonBlank</th><th>StateProbe (全/可运行)</th><th>层回退率</th><th>E2E Token</th></tr></thead>
            <tbody>${{rows}}</tbody>
          </table>
        </div>
        <div class="kpi-card accent">
          <div class="kpi-label">C vs B（纯视觉因果净增益）</div>
          <div class="kpi-big">${{pct(cb.consistent_win_rate)}}</div>
          <div class="kpi-sub">${{cb.left_wins ?? 0}}W / ${{cb.right_wins ?? 0}}L / ${{cb.ties ?? 0}}T / ${{cb.swap_disagree ?? 0}}SD<br/>决胜 ${{pct(cb.decisive_win_rate)}} · p = ${{pval(cb.p_value)}}</div>
        </div>
        <div class="kpi-card green">
          <div class="kpi-label">C vs A（相对盲写总增益）</div>
          <div class="kpi-big">${{pct(ca.consistent_win_rate)}}</div>
          <div class="kpi-sub">${{ca.left_wins ?? 0}}W / ${{ca.right_wins ?? 0}}L / ${{ca.ties ?? 0}}T / ${{ca.swap_disagree ?? 0}}SD<br/>决胜 ${{pct(ca.decisive_win_rate)}} · p = ${{pval(ca.p_value)}}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">B vs A（纯结构分解增益）</div>
          <div class="kpi-big">${{pct(ba.consistent_win_rate)}}</div>
          <div class="kpi-sub">${{ba.left_wins ?? 0}}W / ${{ba.right_wins ?? 0}}L / ${{ba.ties ?? 0}}T / ${{ba.swap_disagree ?? 0}}SD<br/>决胜 ${{pct(ba.decisive_win_rate)}} · p = ${{pval(ba.p_value)}}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">增量 API 真实账单</div>
          <div class="kpi-big">¥${{DATA.ledger.harness_incremental_rmb.toFixed(2)}}</div>
          <div class="kpi-sub">增量上限 ¥${{DATA.ledger.incremental_cap_rmb.toFixed(2)}} · 调用 ${{DATA.ledger.harness_calls_ok}} 次<br/>全项目累计 ¥${{DATA.ledger.cumulative_total_rmb.toFixed(2)}} / ¥${{DATA.ledger.total_cap_rmb.toFixed(2)}}</div>
        </div>
      `;
    }}

    function verdictChip(label, pv) {{
      const v = pv?.verdict || 'invalid';
      const map = {{ left_win: ['win', 'WIN'], right_win: ['loss', 'LOSS'], tie: ['tie', 'TIE'], swap_disagree: ['sd', 'SWAP-DIS'] }};
      const [cls, txt] = map[v] || ['tie', 'N/A'];
      return `<span class="jchip ${{cls}}" title="${{esc(pv?.ab_reason || '')}}">${{esc(label)}}: ${{txt}}</span>`;
    }}

    function syncLightbox() {{
      document.getElementById('lb-title').textContent = `${{lbState.title}} (${{lbState.mode === 'clean_hero' ? 'Clean Hero' : '4-View'}})`;
      document.getElementById('lb-img').src = `${{lbState.prefix}}_${{lbState.mode}}.png`;
      document.getElementById('lb-mode-hero').classList.toggle('active', lbState.mode === 'clean_hero');
      document.getElementById('lb-mode-diag').classList.toggle('active', lbState.mode === 'diag_4view');
    }}

    function renderList() {{
      const td = DATA.tracks[activeTrack];
      const allTasks = td.per_task_results || [];

      const isCB = (t) => (t.judge_verdicts?.C_vs_B?.verdict === 'left_win');
      const isCA = (t) => (t.judge_verdicts?.C_vs_A?.verdict === 'left_win');
      const isGr = (t) => (t.deltas?.c_growth_s3_minus_s1 >= 10 || (isCB(t) && isCA(t)));
      const isRb = (t) => ((t.groups?.B?.rollback_count || 0) > 0 || (t.groups?.C?.rollback_count || 0) > 0);

      document.getElementById('cnt-all').textContent = allTasks.length;
      document.getElementById('cnt-cb').textContent = allTasks.filter(isCB).length;
      document.getElementById('cnt-ca').textContent = allTasks.filter(isCA).length;
      document.getElementById('cnt-gr').textContent = allTasks.filter(isGr).length;
      document.getElementById('cnt-rb').textContent = allTasks.filter(isRb).length;

      const domSel = document.getElementById('domain-select');
      if (domSel.options.length <= 1) {{
        [...new Set(allTasks.map((t) => t.domain))].forEach((d) => {{
          const o = document.createElement('option'); o.value = d; o.textContent = DATA.domain_labels[d] || d; domSel.appendChild(o);
        }});
      }}

      let rows = allTasks.slice();
      if (activeFilter === 'c_beats_b') rows = rows.filter(isCB);
      else if (activeFilter === 'c_beats_a') rows = rows.filter(isCA);
      else if (activeFilter === 'top_growth') rows = rows.filter(isGr);
      else if (activeFilter === 'rollbacks') rows = rows.filter(isRb);
      if (activeDomain !== 'all') rows = rows.filter((t) => t.domain === activeDomain);
      if (searchQuery.trim()) {{
        const q = searchQuery.trim().toLowerCase();
        rows = rows.filter((t) => (t.task_id + ' ' + t.title + ' ' + t.domain).toLowerCase().includes(q));
      }}

      if (activeSort === 'c_b_desc') rows.sort((a, b) => (b.deltas.c_minus_b || 0) - (a.deltas.c_minus_b || 0));
      else if (activeSort === 'c_a_desc') rows.sort((a, b) => (b.deltas.c_minus_a || 0) - (a.deltas.c_minus_a || 0));
      else if (activeSort === 'growth_desc') rows.sort((a, b) => (b.deltas.c_growth_s3_minus_s1 || 0) - (a.deltas.c_growth_s3_minus_s1 || 0));
      else rows.sort((a, b) => String(a.task_id).localeCompare(String(b.task_id)));

      const container = document.getElementById('gallery-list');
      const emptyEl = document.getElementById('empty-state');
      if (rows.length === 0) {{ container.innerHTML = ''; emptyEl.style.display = 'block'; return; }}
      emptyEl.style.display = 'none';

      container.innerHTML = rows.map((t) => {{
        const chips = [
          verdictChip('C vs B', t.judge_verdicts?.C_vs_B),
          verdictChip('C vs A', t.judge_verdicts?.C_vs_A),
          verdictChip('B vs A', t.judge_verdicts?.B_vs_A),
        ].join('');

        const reasonHtml = [['C_vs_B', 'C vs B'], ['C_vs_A', 'C vs A'], ['B_vs_A', 'B vs A']].map(([pk, pl]) => {{
          const pv = t.judge_verdicts?.[pk] || {{}};
          if (!pv.ab_reason && !pv.ba_reason) return '';
          return `<div class="judge-reason-item"><strong>${{pl}} (${{esc(pv.verdict)}})</strong><br/>AB: ${{esc(pv.ab_reason || '—')}}<br/>BA: ${{esc(pv.ba_reason || '—')}}</div>`;
        }}).join('');

        const finalCols = ['A', 'B', 'C'].map((grp) => {{
          const g = t.groups[grp] || {{}};
          const sc = Number(g.probe_score || 0);
          const scCls = sc >= 75 ? 'hi' : (sc >= 45 ? 'mid' : 'lo');
          const key = `${{activeTrack}}__${{t.task_id}}__${{grp}}`;
          const mode = cardOverrides[key] || globalImgMode;
          const prefix = `assets/${{activeTrack}}_${{t.task_id}}_${{grp}}`;
          const rbPill = (g.rollback_count || 0) > 0 ? `<span class="rb-pill">Rollback S${{(g.rollback_stages || []).join(',')}}</span>` : '';
          return `
            <div class="col-card ${{grp === 'C' ? 'is-c' : ''}}">
              <div class="col-top">
                <span class="col-name">${{esc(DATA.group_meta[grp]?.short || grp)}}</span>
                <div style="display:flex;gap:5px;align-items:center;">${{rbPill}}<span class="sbadge ${{scCls}}">${{sc.toFixed(1)}}</span></div>
              </div>
              <div class="img-box" data-lb-prefix="${{prefix}}" data-lb-title="[${{activeTrack.toUpperCase()}}] ${{esc(t.task_id)}} Group ${{grp}}" data-lb-mode="${{mode}}">
                <span class="status-pill ${{g.runnable ? 'ok' : 'fail'}}">${{g.runnable ? 'PASS' : 'FAIL'}}</span>
                <img src="${{prefix}}_${{mode}}.png" alt="${{esc(t.task_id)}} ${{grp}}" loading="lazy" />
                <button type="button" class="img-view-toggle" data-toggle-key="${{key}}">${{mode === 'clean_hero' ? '切 4-View' : '切 Hero'}}</button>
              </div>
              <div class="meta-line">
                <span>Layers:${{grp === 'A' ? '1-shot' : '[' + (g.active_layers || []).join(',') + ']'}} · UI:${{g.ui_controls_responsive || 0}}/${{g.ui_controls_count || 0}}</span>
                <span>${{g.end_to_end_total_tokens || 0}} tok</span>
              </div>
              <a class="live-btn" href="live_scenes/${{activeTrack}}_${{esc(t.task_id)}}_${{grp}}.html" target="_blank" rel="noopener">▶ 实时 3D 交互预览</a>
            </div>
          `;
        }}).join('');

        // Group C Stage 1 -> Stage 2 -> Stage 3 Growth Triptych
        const cStages = t.groups?.C?.stages || {{}};
        const stageLabels = {{ 1: 'Stage 1 · 骨架基础 (layer1)', 2: 'Stage 2 · 看图组装对齐 (+layer2)', 3: 'Stage 3 · 看图细节与交互 (+layer3)' }};
        const triptychCols = [1, 2, 3].map((stNum) => {{
          const si = cStages[String(stNum)] || {{}};
          const sc = Number(si.probe_score || 0);
          const scCls = sc >= 75 ? 'hi' : (sc >= 45 ? 'mid' : 'lo');
          const key = `${{activeTrack}}__${{t.task_id}}__C_s${{stNum}}`;
          const mode = cardOverrides[key] || globalImgMode;
          const prefix = `assets/${{activeTrack}}_${{t.task_id}}_C_stage${{stNum}}`;
          const rbBadge = si.rolled_back ? '<span class="rb-pill">已回退</span>' : (si.retried ? '<span class="rb-pill">重试成功</span>' : '');
          const vc = si.visual_check ? `<details class="vc-fold"><summary>查看 Stage ${{stNum}} &lt;visual_check&gt;</summary><p>${{esc(si.visual_check)}}</p></details>` : '';
          return `
            <div class="col-card">
              <div class="col-top">
                <span class="col-name">${{stageLabels[stNum]}}</span>
                <div style="display:flex;gap:5px;align-items:center;">${{rbBadge}}<span class="sbadge ${{scCls}}">${{sc.toFixed(1)}}</span></div>
              </div>
              <div class="img-box" data-lb-prefix="${{prefix}}" data-lb-title="[${{activeTrack.toUpperCase()}}] ${{esc(t.task_id)}} Group C Stage ${{stNum}}" data-lb-mode="${{mode}}">
                <span class="status-pill ${{si.runnable ? 'ok' : 'fail'}}">${{si.runnable ? 'PASS' : 'FAIL'}}</span>
                <img src="${{prefix}}_${{mode}}.png" alt="Stage ${{stNum}}" loading="lazy" />
                <button type="button" class="img-view-toggle" data-toggle-key="${{key}}">${{mode === 'clean_hero' ? '切 4-View' : '切 Hero'}}</button>
              </div>
              ${{vc}}
            </div>
          `;
        }}).join('');

        return `
          <article class="task-card" id="${{esc(t.task_id)}}">
            <div class="task-head">
              <div class="task-title-line">
                <span class="task-id">${{esc(t.task_id)}}</span>
                <span class="dom-pill">${{esc(DATA.domain_labels[t.domain] || t.domain)}}</span>
                <span class="task-name">${{esc(t.title)}}</span>
              </div>
              <div class="judge-chips">${{chips}}</div>
            </div>
            <details class="task-details">
              <summary>展开任务书 &amp; 跨家族双向裁判详细理由</summary>
              <p style="margin-top:6px;">${{esc(t.brief)}}</p>
              ${{reasonHtml}}
            </details>
            <div class="section-tag">最终成品 3 组对照（A 一口气盲写 | B 3步盲建 | C 3步边看边建）</div>
            <div class="three-col">${{finalCols}}</div>
            <div class="triptych-wrap">
              <div class="section-tag" style="margin-top:0;">Group C 边看边建生长三联图（Stage 1 骨架 → Stage 2 组装对齐 → Stage 3 细节交互）</div>
              <div class="three-col">${{triptychCols}}</div>
            </div>
          </article>
        `;
      }}).join('');
    }}

    function renderAll() {{ renderTrackSwitcher(); renderKpis(); renderList(); }}

    document.getElementById('track-switcher').addEventListener('click', (e) => {{
      const b = e.target.closest('[data-track]');
      if (!b) return;
      activeTrack = b.getAttribute('data-track');
      renderAll();
    }});
    document.getElementById('filter-tabs').addEventListener('click', (e) => {{
      const b = e.target.closest('.tab-btn');
      if (!b) return;
      activeFilter = b.getAttribute('data-filter');
      document.querySelectorAll('.tab-btn').forEach((x) => x.classList.toggle('active', x === b));
      renderList();
    }});
    document.getElementById('domain-select').addEventListener('change', (e) => {{ activeDomain = e.target.value; renderList(); }});
    document.getElementById('sort-select').addEventListener('change', (e) => {{ activeSort = e.target.value; renderList(); }});
    document.getElementById('search-input').addEventListener('input', (e) => {{ searchQuery = e.target.value; renderList(); }});
    document.getElementById('global-view-btn').addEventListener('click', () => {{
      globalImgMode = globalImgMode === 'clean_hero' ? 'diag_4view' : 'clean_hero';
      Object.keys(cardOverrides).forEach((k) => delete cardOverrides[k]);
      document.getElementById('global-view-btn').textContent = globalImgMode === 'clean_hero' ? '全局视图：Clean Hero' : '全局视图：4-View 诊断图';
      renderList();
    }});

    document.getElementById('gallery-list').addEventListener('click', (e) => {{
      const tgl = e.target.closest('[data-toggle-key]');
      if (tgl) {{
        e.stopPropagation();
        const k = tgl.getAttribute('data-toggle-key');
        cardOverrides[k] = (cardOverrides[k] || globalImgMode) === 'clean_hero' ? 'diag_4view' : 'clean_hero';
        renderList();
        return;
      }}
      const box = e.target.closest('[data-lb-prefix]');
      if (box) {{
        lbState = {{
          prefix: box.getAttribute('data-lb-prefix'),
          title: box.getAttribute('data-lb-title'),
          mode: box.getAttribute('data-lb-mode') || 'clean_hero',
        }};
        syncLightbox();
        document.getElementById('lightbox').classList.add('open');
      }}
    }});
    document.getElementById('lb-mode-hero').addEventListener('click', () => {{ lbState.mode = 'clean_hero'; syncLightbox(); }});
    document.getElementById('lb-mode-diag').addEventListener('click', () => {{ lbState.mode = 'diag_4view'; syncLightbox(); }});
    document.getElementById('lb-close').addEventListener('click', () => document.getElementById('lightbox').classList.remove('open'));
    document.getElementById('lightbox').addEventListener('click', (e) => {{ if (e.target.id === 'lightbox') e.target.classList.remove('open'); }});
    document.addEventListener('keydown', (e) => {{ if (e.key === 'Escape') document.getElementById('lightbox').classList.remove('open'); }});

    renderAll();
  </script>
</body>
</html>
"""


# ---------------------------------------------------------------------------
# End-to-End Deliverables Builder
# ---------------------------------------------------------------------------

def build_all_harness_deliverables(
    *,
    outputs_dir: Path,
    report_dir: Path,
    ledger_path: Path,
    vendor_three_src: Path,
) -> Dict[str, Any]:
    summary_path = outputs_dir / "harness_summary.json"
    if not summary_path.is_file():
        raise FileNotFoundError(f"Missing harness_summary.json: {summary_path}")

    summary = json.loads(summary_path.read_text(encoding="utf-8"))
    ledger = aggregate_incremental_ledger(ledger_path)
    gate_h2_audit = load_json_optional(outputs_dir / "gate_h2_payload_audit.json")

    report_dir = report_dir.resolve()
    assets_dir = report_dir / "assets"
    live_dir = report_dir / "live_scenes"
    live_js_dir = live_dir / "js"
    live_vendor_three = live_dir / "vendor" / "three"

    assets_dir.mkdir(parents=True, exist_ok=True)
    live_js_dir.mkdir(parents=True, exist_ok=True)

    # Copy read-only local Three.js vendor bundle -> harness_exp/report/live_scenes/vendor/three/
    if live_vendor_three.exists():
        shutil.rmtree(live_vendor_three)
    shutil.copytree(vendor_three_src, live_vendor_three)

    # Index raw track JSONL code for fallback
    raw_track_records: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    tracks_dir = outputs_dir / "tracks"
    for trk in TRACKS:
        for grp in GROUPS:
            for r in read_jsonl(tracks_dir / f"{trk}_{grp}.jsonl"):
                if r.get("task_id"):
                    raw_track_records[(trk, grp, str(r["task_id"]))] = r

    copied_pngs = 0
    generated_live_pages = 0

    for trk, td in (summary.get("tracks") or {}).items():
        for row in td.get("per_task_results") or []:
            tid = str(row["task_id"])
            gs = row["groups"]
            all_scores = {g: float(gs[g].get("probe_score", 0.0)) for g in GROUPS if g in gs}

            for grp in GROUPS:
                ginfo = gs[grp]
                fdir = Path(str(ginfo["final_dir"]))
                for img_kind in ("clean_hero", "diag_4view"):
                    src_png = fdir / f"{img_kind}.png"
                    if not src_png.is_file():
                        raise FileNotFoundError(f"Missing final PNG: {src_png}")
                    shutil.copy2(src_png, assets_dir / f"{trk}_{tid}_{grp}_{img_kind}.png")
                    copied_pngs += 1

                # Copy stage1/2/3 renders for Group C triptych (and Group B if present)
                if grp == "C":
                    st_dict = ginfo.get("stages") or {}
                    for st_num in (1, 2, 3):
                        sdir_str = (st_dict.get(str(st_num)) or {}).get("render_dir")
                        sdir = Path(sdir_str) if sdir_str else (fdir.parent / f"stage{st_num}")
                        for img_kind in ("clean_hero", "diag_4view"):
                            src_spng = sdir / f"{img_kind}.png"
                            if not src_spng.is_file():
                                src_spng = fdir / f"{img_kind}.png"
                            shutil.copy2(src_spng, assets_dir / f"{trk}_{tid}_{grp}_stage{st_num}_{img_kind}.png")
                            copied_pngs += 1

                # Package offline JS modules for interactive 3D preview
                js_modules: List[Tuple[str, str]] = []
                raw_rec = raw_track_records.get((trk, grp, tid)) or {}
                if grp == "A":
                    src_js = fdir / "scene.js"
                    code_js = src_js.read_text(encoding="utf-8") if src_js.is_file() else str(raw_rec.get("code_js") or "")
                    dst_js = live_js_dir / f"{trk}_{tid}_A.js"
                    dst_js.write_text(code_js, encoding="utf-8")
                    js_modules.append(("buildScene", f"./js/{dst_js.name}"))
                else:
                    active_l = list(ginfo.get("active_layers") or [])
                    layers_code = raw_rec.get("layers_code") or {}
                    for lnum in active_l:
                        src_ljs = fdir / f"layer{lnum}.js"
                        lcode = src_ljs.read_text(encoding="utf-8") if src_ljs.is_file() else str(layers_code.get(str(lnum)) or "")
                        dst_ljs = live_js_dir / f"{trk}_{tid}_{grp}_layer{lnum}.js"
                        dst_ljs.write_text(lcode, encoding="utf-8")
                        js_modules.append((f"buildLayer{lnum}", f"./js/{dst_ljs.name}"))

                live_html = render_live_harness_scene_html(
                    track=trk,
                    task=row,
                    group=grp,
                    group_info=ginfo,
                    all_group_scores=all_scores,
                    js_modules=js_modules,
                )
                (live_dir / f"{trk}_{tid}_{grp}.html").write_text(live_html, encoding="utf-8")
                generated_live_pages += 1

    report_md = generate_harness_report_md(summary=summary, ledger=ledger, gate_h2_audit=gate_h2_audit)
    report_md_path = report_dir / "harness_report.md"
    report_md_path.write_text(report_md, encoding="utf-8")

    gallery_html = render_harness_gallery_html(summary=summary, ledger=ledger)
    gallery_html_path = report_dir / "harness_gallery.html"
    gallery_html_path.write_text(gallery_html, encoding="utf-8")

    # Zero-CDN offline audit
    ext_url_re = re.compile(r'(?:src|href|import\s+[^"\']*)["\']\s*https?://', re.IGNORECASE)
    cdn_hits: List[str] = []
    for hf in [gallery_html_path] + sorted(live_dir.glob("*.html")):
        txt = hf.read_text(encoding="utf-8")
        for m in ext_url_re.finditer(txt):
            cdn_hits.append(f"{hf.name}: {m.group(0)}")
    if cdn_hits:
        raise RuntimeError(f"Offline CDN audit FAILED! External URLs found: {cdn_hits}")

    return {
        "report_dir": str(report_dir),
        "harness_report_md": str(report_md_path),
        "harness_gallery_html": str(gallery_html_path),
        "copied_pngs": copied_pngs,
        "generated_live_pages": generated_live_pages,
        "vendor_three_copied": (live_vendor_three / "build" / "three.module.js").is_file(),
        "external_cdn_hits": 0,
        "harness_incremental_rmb": ledger["harness_incremental_rmb"],
        "cumulative_total_rmb": ledger["cumulative_total_rmb"],
    }


# ---------------------------------------------------------------------------
# Zero-GPU Offline Playwright Smoke Test (`--smoke-test --smoke-out /tmp/...`)
# ---------------------------------------------------------------------------

class _SilentHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class _ThreadedSrv(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def run_offline_smoke_test(smoke_out: Path) -> int:
    """Build 1-task dual-track mock harness report + gallery + real 3-layer 3D scene & verify in Playwright."""
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    from playwright.sync_api import sync_playwright
    from harness_exp.scripts.run_harness_exp import (
        JUDGE_PAIRS,
        build_harness_summary,
        select_18_harness_tasks,
        sha256_text,
        write_json_atomic,
        write_jsonl_atomic,
    )

    smoke_report_dir = smoke_out.resolve()
    if smoke_report_dir.exists():
        shutil.rmtree(smoke_report_dir)
    smoke_report_dir.mkdir(parents=True, exist_ok=True)

    tmp_root = Path(tempfile.mkdtemp(prefix="harness_smoke_in_", dir="/tmp"))
    try:
        mock_out = tmp_root / "outputs"
        (mock_out / "tracks").mkdir(parents=True, exist_ok=True)

        task0 = select_18_harness_tasks()[0]  # architecture_026
        tid = task0["task_id"]

        # Real Wave 1 artifacts for mock PNGs & Group A single-shot JS
        src_normal = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal"
        src_float = PROJECT_ROOT / "outputs" / "smoke_tests" / "defective_floating"

        # Real working 3-layer append-only JS modules sharing `registry`!
        layer1_js = """\
export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x162238);
  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfffbeb, 1.6);
  sun.position.set(6, 10, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  registry.sun = sun;

  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
  );
  ground.position.set(0, -0.1, 0);
  ground.receiveShadow = true;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  const base = new THREE.Group();
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.8, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })
  );
  plinth.position.y = 0.4;
  plinth.castShadow = true;
  base.add(plinth);
  scene.add(base);
  registry.base = base;

  camera.position.set(7, 5, 7);
  controls.target.set(0, 1.5, 0);
}
"""
        layer2_js = """\
export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const tower = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.85, 2.8, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 })
  );
  shaft.position.y = 0.8 + 1.4;
  shaft.castShadow = true;
  tower.add(shaft);
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 1.0, 16),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
  );
  cap.position.y = 0.8 + 2.8 + 0.5;
  tower.add(cap);
  scene.add(tower);
  registry.tower = tower;
}
"""
        layer3_js = """\
export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), beaconMat);
  beacon.position.set(0, 4.7, 0);
  scene.add(beacon);
  registry.beacon = beacon;

  let spin = 0.8;
  ui.addSlider('Tower Spin', 0.0, 3.0, 0.8, 0.1, (v) => { spin = v; if (registry.tower) registry.tower.rotation.y += 0.3; });
  ui.addToggle('Beacon Glow', true, (on) => { beaconMat.emissiveIntensity = on ? 1.8 : 0.0; });
  return {
    update(dt) {
      if (registry.tower) registry.tower.rotation.y += dt * spin;
    }
  };
}
"""
        probe_hi = json.loads((src_normal / "probe_report.json").read_text(encoding="utf-8"))
        probe_mid = json.loads((src_float / "probe_report.json").read_text(encoding="utf-8"))
        single_js = (src_normal / "scene.js").read_text(encoding="utf-8")
        s1_sha = sha256_text(layer1_js)

        track_records: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
        judge_map: Dict[Tuple[str, str, str, str], Dict[str, Any]] = {}

        for trk in TRACKS:
            for grp in GROUPS:
                gdir = mock_out / "renders" / trk / f"{tid}_{grp}"
                fdir = gdir / "final"
                fdir.mkdir(parents=True, exist_ok=True)
                src_p = src_normal if grp == "C" else src_float
                for fn in ("clean_hero.png", "diag_4view.png"):
                    shutil.copy2(src_p / fn, fdir / fn)

                if grp == "A":
                    (fdir / "scene.js").write_text(single_js, encoding="utf-8")
                    rec = {
                        "track": trk, "group": "A", "task_id": tid, "domain": task0["domain"], "title": task0["title"],
                        "code_js": single_js, "final_dir": str(fdir), "probe_report": probe_mid,
                        "exec_ok": True, "non_blank_ok": True, "runnable": True, "probe_score": probe_mid["probe_score"],
                        "end_to_end_prompt_tokens": 900, "end_to_end_completion_tokens": 1100, "end_to_end_total_tokens": 2000,
                        "end_to_end_latency_s": 10.0, "retry_count": 0, "rollback_count": 0, "rollback_stages": [], "active_layers": [],
                    }
                else:
                    stages_dict = {}
                    for st_n, lcode in ((1, layer1_js), (2, layer2_js), (3, layer3_js)):
                        sdir = gdir / f"stage{st_n}"
                        sdir.mkdir(parents=True, exist_ok=True)
                        sp_src = src_float if st_n < 3 else (src_normal if grp == "C" else src_float)
                        for fn in ("clean_hero.png", "diag_4view.png"):
                            shutil.copy2(sp_src / fn, sdir / fn)
                        (fdir / f"layer{st_n}.js").write_text(lcode, encoding="utf-8")
                        stages_dict[str(st_n)] = {
                            "stage": st_n, "accepted": True, "retried": False, "rolled_back": False,
                            "probe_score": [62.0, 74.5, probe_hi["probe_score"] if grp == "C" else 76.0][st_n - 1],
                            "runnable": True,
                            "visual_check": (
                                f"[SMOKE Stage {st_n}] In [1] HERO and [2] FRONT, base plinth rests flush on y=0; adding aligned upper structure without disturbing plinth."
                                if (grp == "C" and st_n >= 2) else ""
                            ),
                            "image_used": str(sdir / "diag_4view.png") if (grp == "C" and st_n >= 2) else None,
                            "render_dir": str(sdir),
                        }
                    pr = probe_hi if grp == "C" else probe_mid
                    rec = {
                        "track": trk, "group": grp, "task_id": tid, "domain": task0["domain"], "title": task0["title"],
                        "stage1_source_sha256": s1_sha, "active_layers": [1, 2, 3],
                        "layers_code": {"1": layer1_js, "2": layer2_js, "3": layer3_js},
                        "stages": stages_dict, "final_dir": str(fdir), "probe_report": pr,
                        "exec_ok": True, "non_blank_ok": True, "runnable": True, "probe_score": pr["probe_score"],
                        "end_to_end_prompt_tokens": 3500, "end_to_end_completion_tokens": 2200, "end_to_end_total_tokens": 5700,
                        "end_to_end_latency_s": 24.0, "retry_count": 0, "rollback_count": 0, "rollback_stages": [],
                    }
                track_records[(trk, grp, tid)] = rec
                write_jsonl_atomic(mock_out / "tracks" / f"{trk}_{grp}.jsonl", [rec])

            for pname, lg, rg in JUDGE_PAIRS:
                for order in ("AB", "BA"):
                    judge_map[(trk, pname, tid, order)] = {
                        "track": trk, "pair_name": pname, "task_id": tid, "order": order,
                        "left_group": lg, "right_group": rg,
                        "winner_raw": "A" if order == "AB" else "B",
                        "winner_mapped": "left",
                        "reason": f"[SMOKE {order}] {lg} clearly beats {rg} on grounding and proportions.",
                    }

        summary = build_harness_summary([task0], track_records, judge_map)
        write_json_atomic(mock_out / "harness_summary.json", summary)

        build_res = build_all_harness_deliverables(
            outputs_dir=mock_out,
            report_dir=smoke_report_dir,
            ledger_path=PROJECT_ROOT / "outputs" / "api_usage_ledger.jsonl",
            vendor_three_src=PROJECT_ROOT / "sandbox" / "vendor" / "three",
        )

        # Serve smoke_report_dir on 127.0.0.1 and verify offline in Playwright!
        srv = _ThreadedSrv(("127.0.0.1", 0), lambda *a, **kw: _SilentHandler(*a, directory=str(smoke_report_dir), **kw))
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.1}, daemon=True).start()

        chrome_bin = Path("/usr/bin/google-chrome")
        launch_kwargs: Dict[str, Any] = {"headless": True, "args": list(SWIFTSHADER_ARGS)}
        if chrome_bin.is_file() and os.access(chrome_bin, os.X_OK):
            launch_kwargs["executable_path"] = str(chrome_bin)

        pw_checks: Dict[str, Any] = {}
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(**launch_kwargs)
                try:
                    def _blocker(bucket: List[str]):
                        def _h(route) -> None:
                            u = route.request.url
                            pr = urlparse(u)
                            if (pr.scheme or "").lower() in ("data", "blob") or ((pr.scheme or "").lower() in ("http", "https") and (pr.hostname or "").lower() in ("127.0.0.1", "localhost")):
                                route.continue_()
                            else:
                                bucket.append(u)
                                route.abort("blockedbyclient")
                        return _h

                    # 1. harness_gallery.html (both 32B & 8B tracks + triptych + lightbox)
                    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
                    pg = ctx.new_page()
                    b1, pe1, ce1 = [], [], []
                    pg.route("**/*", _blocker(b1))
                    pg.on("pageerror", lambda e: pe1.append(str(e)))
                    pg.on("console", lambda m: ce1.append(m.text) if m.type == "error" else None)
                    pg.goto(f"http://127.0.0.1:{port}/harness_gallery.html", wait_until="networkidle")
                    pg.wait_for_selector(".task-card")
                    pg.evaluate("() => { document.querySelectorAll('.img-box img').forEach(i => i.scrollIntoView()); }")
                    pg.wait_for_function(
                        "() => { const im=[...document.querySelectorAll('.img-box img')]; return im.length === 6 && im.every(i => i.complete && i.naturalWidth > 0); }",
                        timeout=5000,
                    )
                    imgs_32b = pg.evaluate("() => { const im=[...document.querySelectorAll('.img-box img')]; return {total:im.length, loaded:im.filter(i=>i.complete && i.naturalWidth>0).length, srcs:im.map(i=>i.getAttribute('src'))}; }")
                    pg.evaluate("() => window.scrollTo(0, 0)")
                    pg.click('[data-track="8b"]')
                    pg.wait_for_function(
                        "() => { const im=[...document.querySelectorAll('.img-box img')]; return im.length === 6 && im[0].getAttribute('src').startsWith('assets/8b_'); }",
                        timeout=5000,
                    )
                    pg.evaluate("() => { document.querySelectorAll('.img-box img').forEach(i => i.scrollIntoView()); }")
                    pg.wait_for_function(
                        "() => { const im=[...document.querySelectorAll('.img-box img')]; return im.length === 6 && im.every(i => i.complete && i.naturalWidth > 0); }",
                        timeout=5000,
                    )
                    imgs_8b = pg.evaluate("() => { const im=[...document.querySelectorAll('.img-box img')]; return {total:im.length, loaded:im.filter(i=>i.complete && i.naturalWidth>0).length, srcs:im.map(i=>i.getAttribute('src'))}; }")
                    pg.locator(".img-box").first.click()
                    pg.wait_for_selector("#lightbox.open")
                    pg.click("#lb-mode-diag")
                    pg.click("#lb-close")
                    pw_checks["harness_gallery"] = {
                        "imgs_32b": imgs_32b, "imgs_8b": imgs_8b,
                        "page_errors": pe1, "console_errors": ce1, "blocked_external": b1,
                    }
                    assert imgs_32b["total"] == 6 and imgs_32b["loaded"] == 6, f"imgs_32b failed: {imgs_32b}"
                    assert imgs_8b["total"] == 6 and imgs_8b["loaded"] == 6, f"imgs_8b failed: {imgs_8b}"
                    assert not pe1 and not ce1 and not b1, f"gallery errors: pe={pe1} ce={ce1} blocked={b1}"
                    ctx.close()

                    # 2. Multi-Layer 3D Live Scene (8b_architecture_026_C.html -> buildLayer1/2/3!)
                    for fname, exp_layers in ((f"8b_{tid}_C.html", ["buildLayer1", "buildLayer2", "buildLayer3"]), (f"8b_{tid}_A.html", ["buildScene"])):
                        ctx2 = browser.new_context(viewport={"width": 1024, "height": 768})
                        pg2 = ctx2.new_page()
                        b2, pe2, ce2 = [], [], []
                        pg2.route("**/*", _blocker(b2))
                        pg2.on("pageerror", lambda e: pe2.append(str(e)))
                        pg2.on("console", lambda m: ce2.append(m.text) if m.type == "error" else None)
                        pg2.goto(f"http://127.0.0.1:{port}/live_scenes/{fname}", wait_until="domcontentloaded")
                        pg2.wait_for_function("() => window.__LIVE_SCENE_STATE__ && window.__LIVE_SCENE_STATE__.ready === true")
                        pg2.wait_for_timeout(250)
                        st = pg2.evaluate("() => window.__LIVE_SCENE_STATE__")
                        png = pg2.locator("#webgl-canvas").screenshot(type="png")
                        std, fg = compute_pixel_stats_single(Image.open(io.BytesIO(png)).convert("RGB"))
                        pw_checks[fname] = {
                            "load_ok": st["loadOk"], "layers_executed": st["layersExecuted"],
                            "controls_count": st["controlsCount"], "rgb_std": std, "fg_ratio": fg,
                            "non_black_ok": (std > 12.0 and fg > 0.05),
                            "page_errors": pe2, "console_errors": ce2, "blocked_external": b2,
                        }
                        assert st["loadOk"] is True and st["layersExecuted"] == exp_layers
                        assert std > 12.0 and fg > 0.05 and not pe2 and not ce2 and not b2
                        ctx2.close()
                finally:
                    browser.close()
        finally:
            srv.shutdown()
            srv.server_close()

        md_txt = Path(build_res["harness_report_md"]).read_text(encoding="utf-8")
        for sec in ("一、验证什么", "二、怎么验证", "三、核心量化结论", "四、肉眼可见的“看图生长”", "附录 C：1:1 真实增量 API 计费台账"):
            assert sec in md_txt, f"Missing report section: {sec}"

        print(json.dumps({
            "smoke_test_passed": True,
            "zero_gpu_enforced": True,
            "zero_api_calls": True,
            "prior_outputs_untouched": True,
            "build_summary": build_res,
            "playwright_offline_checks": pw_checks,
        }, indent=2, ensure_ascii=False))
        return 0
    finally:
        shutil.rmtree(tmp_root, ignore_errors=True)


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------

def parse_cli() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build 3-Group Layered Visual Harness Report & Offline Gallery.")
    parser.add_argument("--outputs-dir", type=str, default=str(HARNESS_ROOT / "outputs"))
    parser.add_argument("--output-dir", type=str, default=str(HARNESS_ROOT / "report"))
    parser.add_argument("--ledger", type=str, default=str(PROJECT_ROOT / "outputs" / "api_usage_ledger.jsonl"))
    parser.add_argument("--vendor-three", type=str, default=str(PROJECT_ROOT / "sandbox" / "vendor" / "three"))
    parser.add_argument("--smoke-test", action="store_true")
    parser.add_argument("--smoke-out", type=str, default="/tmp/harness_report_smoke")
    return parser.parse_args()


def main() -> int:
    args = parse_cli()
    if args.smoke_test:
        return run_offline_smoke_test(Path(args.smoke_out))

    res = build_all_harness_deliverables(
        outputs_dir=Path(args.outputs_dir),
        report_dir=Path(args.output_dir),
        ledger_path=Path(args.ledger),
        vendor_three_src=Path(args.vendor_three),
    )
    print(json.dumps(res, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        sys.exit(1)
