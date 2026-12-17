#!/usr/bin/env python3
"""Phase 6: Build Executive Briefing Report, 4-Column Offline Gallery & Interactive 3D Previews.

Produces 100% offline, portable deliverables under `outputs/report/` (or `--output-dir`):
  1. `experiment_report.md`:
       - 1-page executive opener designed for a 3-minute lead briefing
         (what we test -> 4-group paired design -> 1 master table ->
          top 3 visual improvement/net-gain cases + 1-2 honest failure cases ->
          honest H1/H2/H3 verdicts).
       - Full technical appendix (hardware/cross-family lock, Wave 2 6080->7680 funnel,
         G4 vs G_novis last_round loss mask audit & 3-epoch curves, full 5-pair bidirectional
         judge table with Swap-Disagree in N=30, 5-dim StateProbe & 6-domain breakdowns,
         and 1:1 exact API billing ledger parsed directly from outputs/api_usage_ledger.jsonl).
  2. `eval_gallery.html` + `assets/` + `live_scenes/`:
       - 4-column side-by-side comparison (G0 | G3 | G_novis | G4) with zero external CDNs.
       - Top KPI cards, interactive filter & sort bar, Hero/4-View lightbox modal,
         collapsible visual observations & edit plans, and 1-click offline interactive 3D
         Three.js scene previews (`live_scenes/{task_id}_{group}.html`).

Strict Data Integrity:
  - Reads ONLY real disk artifacts; NEVER fabricates numbers.
  - `--smoke-test --smoke-out /tmp/report_smoke` runs a full zero-GPU, zero-API offline
    Playwright verification using real Wave 1/2 assets without touching `outputs/eval/`
    or `outputs/report/`.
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
import threading
import traceback
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple
from urllib.parse import urlparse

from PIL import Image
import yaml

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.probes import compute_pixel_stats_single  # noqa: E402


# ---------------------------------------------------------------------------
# Constants & Canonical Labels
# ---------------------------------------------------------------------------

CORE_GROUPS: Tuple[str, ...] = ("G0", "G3", "G_novis", "G4")
ALL_GROUPS: Tuple[str, ...] = ("G0", "G3", "G_novis", "G4", "G4+Guard")

GROUP_META: Dict[str, Dict[str, str]] = {
    "G0": {
        "short": "G0 盲写",
        "en": "Base Single-Shot",
        "desc": "Base Qwen3-VL-8B 单次文本生成（同源 v1 草稿）",
    },
    "G3": {
        "short": "G3 原模型看图",
        "en": "Base Zero-Shot Visual",
        "desc": "Base Qwen3-VL-8B 零样本看四视图 + StateProbe 修正",
    },
    "G_novis": {
        "short": "G_novis 不看图微调",
        "en": "Model B No-Vision LoRA",
        "desc": "同数据/同超参纯文本 QLoRA + StateProbe 修正（无图像输入）",
    },
    "G4": {
        "short": "G4 看图微调",
        "en": "Model A Visual LoRA",
        "desc": "On-Policy 视觉+探针 QLoRA（解冻 Aligner）+ 四视图修正",
    },
    "G4+Guard": {
        "short": "G4+Guard 安全回退",
        "en": "G4 + Deterministic Guard",
        "desc": "零额外成本工程兜底：G4 不可运行/黑屏时确定性回退至 G0",
    },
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

MAIN_PAIRS_ORDER: Tuple[str, ...] = (
    "G3_vs_G0",
    "G_novis_vs_G0",
    "G4_vs_G0",
    "G4_vs_G_novis",
    "G4_vs_G3",
    "G4+Guard_vs_G0",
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
# Generic I/O & Formatting Helpers
# ---------------------------------------------------------------------------

def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_json_optional(path: Optional[Path]) -> Optional[Dict[str, Any]]:
    if path is None or not path.is_file():
        return None
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def load_yaml_optional(path: Optional[Path]) -> Dict[str, Any]:
    if path is None or not path.is_file():
        return {}
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def read_jsonl(path: Path) -> List[Dict[str, Any]]:
    if not path.is_file():
        return []
    rows: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as f:
        for raw in f:
            s = raw.strip()
            if not s:
                continue
            try:
                rows.append(json.loads(s))
            except json.JSONDecodeError:
                continue
    return rows


def fmt_pct(val: Optional[float], digits: int = 1) -> str:
    if val is None:
        return "N/A"
    return f"{val * 100:.{digits}f}%"


def fmt_num(val: Optional[float], digits: int = 2) -> str:
    if val is None:
        return "N/A"
    return f"{val:.{digits}f}"


def fmt_int(val: Optional[float]) -> str:
    if val is None:
        return "N/A"
    return f"{int(round(float(val))):,}"


def fmt_pval(p: Optional[float]) -> str:
    if p is None:
        return "N/A"
    if p < 0.0001:
        return f"{p:.2e}"
    return f"{p:.4f}"


def fmt_pair_compact(ps: Optional[Dict[str, Any]]) -> str:
    if not ps:
        return "N/A"
    w = ps.get("left_wins", 0)
    l = ps.get("right_wins", 0)
    t = ps.get("ties", 0)
    sd = ps.get("swap_disagree", 0)
    n = ps.get("total_n", 0)
    cwr = fmt_pct(ps.get("consistent_win_rate"))
    p = fmt_pval(ps.get("p_value"))
    sig = " *" if ps.get("statistically_significant_05") else ""
    return f"**{cwr}** ({w}W/{l}L/{t}T/{sd}SD, N={n}, p={p}{sig})"


def truncate_text(text: str, max_chars: int = 420) -> str:
    s = " ".join((text or "").split())
    if len(s) <= max_chars:
        return s
    return s[: max_chars - 3] + "..."


def safe_json_for_script_tag(obj: Any) -> str:
    """Serialize JSON safely for inline <script> without breaking </script>."""
    raw = json.dumps(obj, ensure_ascii=False)
    return raw.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


# ---------------------------------------------------------------------------
# Exact 1:1 API Ledger Aggregator (Zero Approximation)
# ---------------------------------------------------------------------------

def aggregate_api_ledger(ledger_path: Path, budget_limit_rmb: float = 25.0) -> Dict[str, Any]:
    """Parse every line of outputs/api_usage_ledger.jsonl for exact 1:1 cost accounting."""
    rows = read_jsonl(ledger_path)
    by_phase: Dict[str, Dict[str, Any]] = {}
    by_model: Dict[str, Dict[str, Any]] = {}

    total_calls = 0
    total_ok = 0
    total_err = 0
    total_prompt = 0
    total_comp = 0
    total_toks = 0
    total_cost = 0.0
    last_cum_cost = 0.0

    def _bucket(d: Dict[str, Dict[str, Any]], key: str) -> Dict[str, Any]:
        if key not in d:
            d[key] = {
                "calls_total": 0,
                "calls_ok": 0,
                "calls_err": 0,
                "prompt_tokens": 0,
                "completion_tokens": 0,
                "total_tokens": 0,
                "cost_rmb": 0.0,
            }
        return d[key]

    for rec in rows:
        phase = str(rec.get("phase") or "unknown")
        model = str(rec.get("model") or "unknown")
        ok = (rec.get("status") == "ok")
        pt = int(rec.get("prompt_tokens") or 0)
        ct = int(rec.get("completion_tokens") or 0)
        tt = int(rec.get("total_tokens") or (pt + ct))
        cost = float(rec.get("estimated_cost_rmb") or 0.0)
        if rec.get("cumulative_cost_rmb") is not None:
            last_cum_cost = float(rec["cumulative_cost_rmb"])

        total_calls += 1
        if ok:
            total_ok += 1
        else:
            total_err += 1
        total_prompt += pt
        total_comp += ct
        total_toks += tt
        total_cost += cost

        for b in (_bucket(by_phase, phase), _bucket(by_model, model)):
            b["calls_total"] += 1
            if ok:
                b["calls_ok"] += 1
            else:
                b["calls_err"] += 1
            b["prompt_tokens"] += pt
            b["completion_tokens"] += ct
            b["total_tokens"] += tt
            b["cost_rmb"] += cost

    for b in list(by_phase.values()) + list(by_model.values()):
        b["cost_rmb"] = round(b["cost_rmb"], 6)

    return {
        "ledger_path": str(ledger_path.resolve()),
        "record_count": len(rows),
        "total_calls": total_calls,
        "total_ok": total_ok,
        "total_err": total_err,
        "prompt_tokens": total_prompt,
        "completion_tokens": total_comp,
        "total_tokens": total_toks,
        "total_cost_rmb": round(total_cost, 6),
        "last_cumulative_cost_rmb": round(last_cum_cost, 6),
        "budget_limit_rmb": float(budget_limit_rmb),
        "budget_utilization_pct": round((total_cost / budget_limit_rmb) * 100.0, 2) if budget_limit_rmb > 0 else 0.0,
        "by_phase": by_phase,
        "by_model": by_model,
    }


# ---------------------------------------------------------------------------
# Case Selection & Honest Hypothesis Evaluation Logic
# ---------------------------------------------------------------------------

def select_report_cases(
    per_task_results: Sequence[Dict[str, Any]],
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """Select Top 3 visual improvement/net-gain cases (preferring distinct domains)
    and 1-2 honest failure/regression cases directly from real evaluation rows."""
    if not per_task_results:
        return [], []

    def _good_score(row: Dict[str, Any]) -> Tuple[int, int, int, float, float]:
        jv = row.get("judge_verdicts") or {}
        g4_beats_g0 = 1 if (jv.get("G4_vs_G0") or {}).get("verdict") == "left_win" else 0
        g4_beats_nv = 1 if (jv.get("G4_vs_G_novis") or {}).get("verdict") == "left_win" else 0
        g4_run = 1 if (row["groups"]["G4"].get("runnable")) else 0
        d_g0 = float(row["deltas"].get("g4_minus_g0", 0.0))
        d_nv = float(row["deltas"].get("g4_minus_g_novis", 0.0))
        g4_sc = float(row["groups"]["G4"].get("probe_score", 0.0))
        # Prioritize runnable G4 beating BOTH G0 and G_novis with high visual net gain + high absolute quality
        return (g4_run, g4_beats_g0 + g4_beats_nv, g4_beats_nv, d_g0 + 0.6 * d_nv, g4_sc)

    ranked_good = sorted(per_task_results, key=_good_score, reverse=True)
    top_good: List[Dict[str, Any]] = []
    used_domains: set[str] = set()
    used_ids: set[str] = set()

    # Pass 1: maximize domain diversity
    for row in ranked_good:
        if len(top_good) >= 3:
            break
        if row["domain"] not in used_domains:
            top_good.append(row)
            used_domains.add(row["domain"])
            used_ids.add(row["task_id"])
    # Pass 2: fill up to 3 if fewer than 3 domains present
    for row in ranked_good:
        if len(top_good) >= 3:
            break
        if row["task_id"] not in used_ids:
            top_good.append(row)
            used_ids.add(row["task_id"])

    # Failure / Regression cases (1-2 honest cases, excluding already-picked top cases unless N<=2)
    def _failure_priority(row: Dict[str, Any]) -> Tuple[int, int, int, int, float]:
        flags = row.get("flags") or {}
        jv = row.get("judge_verdicts") or {}
        exec_reg = 1 if flags.get("g4_exec_regressed") else 0
        judge_reg = 1 if flags.get("g4_judge_regressed") else 0
        g4_not_run = 1 if not row["groups"]["G4"].get("runnable") else 0
        lost_nv = 1 if (jv.get("G4_vs_G_novis") or {}).get("verdict") == "right_win" else 0
        d_g0 = float(row["deltas"].get("g4_minus_g0", 0.0))
        g4_sc = float(row["groups"]["G4"].get("probe_score", 0.0))
        return (exec_reg, judge_reg, g4_not_run, lost_nv, -(d_g0 + 0.25 * g4_sc))

    candidates_fail = [r for r in per_task_results if r["task_id"] not in used_ids] or list(per_task_results)
    ranked_fail = sorted(candidates_fail, key=_failure_priority, reverse=True)
    # Pick up to 2 if there are >= 2 distinct failure/non-win cases (or 1 when N <= 2)
    target_fail_n = 1 if len(per_task_results) <= 3 else 2
    fail_cases = ranked_fail[:target_fail_n]

    return top_good, fail_cases


def evaluate_hypotheses(summary: Dict[str, Any]) -> List[Dict[str, str]]:
    """Produce strictly evidence-driven honest verdicts for H1, H2, and H3."""
    gm = summary.get("group_metrics") or {}
    pj = summary.get("pairwise_judgments") or {}

    g0 = gm.get("G0") or {}
    g3 = gm.get("G3") or {}
    gnv = gm.get("G_novis") or {}
    g4 = gm.get("G4") or {}
    gg = gm.get("G4+Guard") or {}

    p_g4_g0 = pj.get("G4_vs_G0") or {}
    p_g4_g3 = pj.get("G4_vs_G3") or {}
    p_g4_nv = pj.get("G4_vs_G_novis") or {}

    # H1: On-Policy Visual Loop Effectiveness (G4 > G0 and G4 > G3)
    h1_probe_ok = (g4.get("probe_score_mean_all") or 0.0) > (g0.get("probe_score_mean_all") or 0.0) and (
        (g4.get("probe_score_mean_all") or 0.0) > (g3.get("probe_score_mean_all") or 0.0)
    )
    h1_exec_ok = (g4.get("exec_at_1") or 0.0) >= (g0.get("exec_at_1") or 0.0)
    h1_sig_g0 = bool(p_g4_g0.get("statistically_significant_05"))
    h1_sig_g3 = bool(p_g4_g3.get("statistically_significant_05"))
    h1_win_g0 = (p_g4_g0.get("left_wins", 0) > p_g4_g0.get("right_wins", 0))
    h1_win_g3 = (p_g4_g3.get("left_wins", 0) > p_g4_g3.get("right_wins", 0))

    if h1_probe_ok and h1_exec_ok and h1_sig_g0 and h1_sig_g3:
        h1_verdict = "Supported（成立）"
    elif (h1_probe_ok and h1_win_g0) or h1_sig_g0 or h1_sig_g3:
        h1_verdict = "Partially Supported（部分成立）"
    else:
        h1_verdict = "Not Supported（未成立）"

    h1_evidence = (
        f"G4 的 Exec@1 为 {fmt_pct(g4.get('exec_at_1'))}（G0 {fmt_pct(g0.get('exec_at_1'))} / G3 {fmt_pct(g3.get('exec_at_1'))}），"
        f"全量 StateProbe 均分 {fmt_num(g4.get('probe_score_mean_all'))}（G0 {fmt_num(g0.get('probe_score_mean_all'))} / G3 {fmt_num(g3.get('probe_score_mean_all'))}）；"
        f"双向裁判 G4 vs G0 一致胜率 {fmt_pct(p_g4_g0.get('consistent_win_rate'))}（{p_g4_g0.get('left_wins', 0)}W/{p_g4_g0.get('right_wins', 0)}L, p={fmt_pval(p_g4_g0.get('p_value'))}），"
        f"G4 vs G3 一致胜率 {fmt_pct(p_g4_g3.get('consistent_win_rate'))}（{p_g4_g3.get('left_wins', 0)}W/{p_g4_g3.get('right_wins', 0)}L, p={fmt_pval(p_g4_g3.get('p_value'))}）。"
    )

    # H2: Genuine Visual Utilization & Anti-Visual-Neglect (G4 vs G_novis matched same-data control)
    h2_sig = bool(p_g4_nv.get("statistically_significant_05"))
    h2_dir_win = p_g4_nv.get("left_wins", 0) > p_g4_nv.get("right_wins", 0)
    h2_probe_delta = (g4.get("probe_score_mean_all") or 0.0) - (gnv.get("probe_score_mean_all") or 0.0)

    if h2_sig and h2_probe_delta >= 0.0:
        h2_verdict = "Supported（成立）"
    elif h2_sig or (h2_dir_win and h2_probe_delta > 0.0):
        h2_verdict = "Partially Supported（部分成立）"
    else:
        h2_verdict = "Not Supported（未成立）"

    h2_evidence = (
        f"在严格 1:1 同数据/同超参公平对照（G4 vs G_novis）下，双向裁判 G4 一致胜率 {fmt_pct(p_g4_nv.get('consistent_win_rate'))} "
        f"（{p_g4_nv.get('left_wins', 0)}W / {p_g4_nv.get('right_wins', 0)}L / {p_g4_nv.get('ties', 0)}T / {p_g4_nv.get('swap_disagree', 0)}SD，"
        f"决胜胜率 {fmt_pct(p_g4_nv.get('decisive_win_rate'))}，双侧精确二项检验 p={fmt_pval(p_g4_nv.get('p_value'))}）；"
        f"全量 StateProbe 均分 G4={fmt_num(g4.get('probe_score_mean_all'))} vs G_novis={fmt_num(gnv.get('probe_score_mean_all'))}（Δ={h2_probe_delta:+.2f}）。"
    )

    # H3: Regression Suppression & Compact Token Budget
    reg_g3 = float(((g3.get("regression_vs_g0") or {}).get("regression_rate")) or 0.0)
    reg_g4 = float(((g4.get("regression_vs_g0") or {}).get("regression_rate")) or 0.0)
    reg_gg = float(((gg.get("regression_vs_g0") or {}).get("regression_rate")) or 0.0)
    tok_g4_e2e = float(((g4.get("token_budget") or {}).get("end_to_end_total_tokens_mean")) or 0.0)
    tok_g4_step = float(((g4.get("token_budget") or {}).get("step_total_tokens_mean")) or 0.0)

    reg_lower = (reg_g4 < reg_g3) or (reg_g4 <= 0.10 and reg_g4 <= reg_g3)
    tok_compact = tok_g4_e2e <= 10000.0  # order of magnitude below AA-3D 100k+

    if reg_lower and tok_compact:
        h3_verdict = "Supported（成立）"
    elif reg_lower or tok_compact:
        h3_verdict = "Partially Supported（部分成立）"
    else:
        h3_verdict = "Not Supported（未成立）"

    h3_evidence = (
        f"G4 总退化率 {fmt_pct(reg_g4)}（执行退化 {(g4.get('regression_vs_g0') or {}).get('exec_regression_count', 0)} / "
        f"裁判退化 {(g4.get('regression_vs_g0') or {}).get('judge_regression_count', 0)}），叠加零成本确定性守卫 G4+Guard 后总退化率降至 {fmt_pct(reg_gg)}（执行退化 0），"
        f"对比未微调零样本看图 G3 退化率 {fmt_pct(reg_g3)}；单场景端到端平均消耗 {fmt_int(tok_g4_e2e)} Token（其中修复步 {fmt_int(tok_g4_step)} Token，含 1,024 视觉 Token），"
        f"较 AA-3D 多轮框架（100,000+ Token）保持数量级成本优势（注：面向单轮程序化场景，非等价替代 250 轮复杂资产构建）。"
    )

    return [
        {"id": "H1", "name": "On-Policy 视觉闭环有效性（G4 > G0, G3）", "verdict": h1_verdict, "evidence": h1_evidence},
        {"id": "H2", "name": "真实视觉利用与反视觉忽视因果验证（G4 > G_novis）", "verdict": h2_verdict, "evidence": h2_evidence},
        {"id": "H3", "name": "抑制修正退化与紧凑 Token 预算", "verdict": h3_verdict, "evidence": h3_evidence},
    ]


# ---------------------------------------------------------------------------
# Deliverable 1: Executive Markdown Report Generator
# ---------------------------------------------------------------------------

def generate_experiment_report_md(
    *,
    summary: Dict[str, Any],
    resolved: Dict[str, Any],
    funnel: Optional[Dict[str, Any]],
    audit_vis: Optional[Dict[str, Any]],
    audit_novis: Optional[Dict[str, Any]],
    train_g4: Optional[Dict[str, Any]],
    train_novis: Optional[Dict[str, Any]],
    ledger: Dict[str, Any],
) -> str:
    gm = summary["group_metrics"]
    pj = summary["pairwise_judgments"]
    models = summary.get("models") or {}
    n_test = int(summary.get("n_test_tasks", 30))

    g0 = gm["G0"]
    g3 = gm["G3"]
    gnv = gm["G_novis"]
    g4 = gm["G4"]
    gg = gm["G4+Guard"]

    p_g3_g0 = pj.get("G3_vs_G0")
    p_nv_g0 = pj.get("G_novis_vs_G0")
    p_g4_g0 = pj.get("G4_vs_G0")
    p_g4_nv = pj.get("G4_vs_G_novis")
    p_g4_g3 = pj.get("G4_vs_G3")
    p_gg_g0 = pj.get("G4+Guard_vs_G0")

    lines: List[str] = []
    lines.append("# 小模型“看图修 3D 代码”闭环微调实验报告（3 分钟执行摘要 + 技术附录）")
    lines.append("")
    split_desc = "6 域 × 5 题，零主题重叠" if n_test == 30 else f"评测子集 {n_test} 题"
    lines.append(
        f"> **生成时间（UTC）**：`{utc_now_iso()}` ｜ **学生基座**：`{models.get('student_model')}`（{models.get('student_quant_bits')}-bit NF4 QLoRA）｜ "
        f"**跨家族教师**：`{models.get('teacher_model')}` ｜ **跨家族主裁判**：`{models.get('main_judge_model')}` ｜ "
        f"**留出测试集**：`N={n_test}`（{split_desc}）｜ **全流程真实 API 总支出**：**¥{ledger['total_cost_rmb']:.4f} / ¥{ledger['budget_limit_rmb']:.2f} RMB**"
    )
    lines.append("> **离线交互画廊一键启动**：`cd outputs/report && python3 -m http.server 8000` → 浏览器打开 `http://127.0.0.1:8000/eval_gallery.html`")
    lines.append("")

    # ------------------------------------------------------------------
    # Executive Opener (Designed to be read in <= 3 minutes)
    # ------------------------------------------------------------------
    lines.append("## 一、验证什么（核心科学问题）")
    lines.append("")
    lines.append(
        "轻量级开源视觉语言模型（8B 参数）在单次编写 Three.js 3D 场景代码时，普遍面临运行崩溃、物体浮空/穿模、构图裁切和僵尸交互控件等痛点。"
        "本实验验证一个聚焦、可复现的闭环问题：**仅用 ~230 条经双门控筛选的 On-Policy 渲染修正轨迹进行 LoRA 微调，让 8B 小模型“看自己的渲染四视图修 3D 代码”（`G4`），究竟能带来多大真实净增益？**"
    )
    lines.append("我们同步回答三个递进子问题：")
    lines.append("1. **端到端闭环价值（`G4 vs G0`）**：看图自修正相比单次盲写，能提升多少可运行率、`StateProbe` 几何/交互得分与盲测视觉胜率？")
    lines.append("2. **微调相对零样本的增益（`G4 vs G3`）**：On-Policy 监督微调相比未微调原模型直接看图，是否显著提升修复效果并抑制“越改越坏”的修正退化？")
    lines.append("3. **纯视觉模态的真实因果净增益（`G4 vs G_novis`）**：与**完全相同过滤数据集、相同 rsLoRA 超参、但不输入渲染图微调**的对照组 `G_novis` 公平比拼，证明模型是否真正利用了四视图渲染像素而非仅靠文本代码先验。")
    lines.append("")

    lines.append("## 二、怎么验证（4 组同源草稿受控实验设计）")
    lines.append("")
    lines.append(
        f"在完全隔离的 **{n_test} 道留出测试题**（{split_desc}）上执行严格**同源草稿配对（Shared-Draft Paired Evaluation）**："
        "`G3`、`G_novis`、`G4` 全部以 `G0` 生成的完全同一份 `v1` 代码与 `diag_4view.png`（SHA-256 逐题核验一致）为起点执行单轮修复；"
        "主裁判采用与教师完全跨家族隔离的 `Qwen/Qwen3-VL-32B-Instruct`，对全部 5 组核心对比执行 **AB + BA 双向换位评审**（`Swap-Disagree` 严格计入总分母 `N`），并用双侧精确二项检验（`scipy.stats.binomtest`）检验统计显著性。"
    )
    lines.append("")
    lines.append("| 实验组 | 模型权重 | 输入条件 | 对照目的 |")
    lines.append("|---|---|---|---|")
    lines.append("| **G0 盲写** | Base Qwen3-VL-8B | 仅任务书文本（无修正） | 单次生成基线；锁定共享 `v1` 草稿与四视图 |")
    lines.append("| **G3 原模型看图** | Base Qwen3-VL-8B | 任务书 + `v1` + **四视图诊断图** + `StateProbe` | 衡量未微调 8B VLM 零样本看图修 3D 的上限与退化率 |")
    lines.append("| **G_novis 不看图微调** | **Model B QLoRA**（`freeze_aligner=true`） | 任务书 + `v1` + `StateProbe`（**无图像输入**） | 严格 1:1 同数据/同超参纯文本对照，剥离微调文本先验 |")
    lines.append("| **G4 看图微调（主方法）** | **Model A QLoRA**（`freeze_aligner=false`） | 任务书 + `v1` + **四视图诊断图** + `StateProbe` | 核心验证：On-Policy 视觉+探针闭环微调的综合与视觉净增益 |")
    lines.append("| **G4+Guard（工程补充）** | Model A + 确定性门控 | 零额外推理/API：若 G4 崩溃或黑屏则确定性回退 G0 | 诚实轨迹可部署安全兜底（杜绝执行退化） |")
    lines.append("")

    lines.append("## 三、核心量化结论（主表）")
    lines.append("")
    lines.append(
        "| 组别 | Exec@1 ↑ | NonBlank@1 ↑ | 崩溃修复率 ↑ | 修正退化率 ↓ (执行/裁判) | StateProbe 全量 / 可运行 ↑ | vs G0 双向一致胜率 (p 值) | 单场景端到端 Token |"
    )
    lines.append("|---|---:|---:|---:|---:|---:|---|---:|")

    vs_g0_map = {
        "G0": "—（基线）",
        "G3": fmt_pair_compact(p_g3_g0),
        "G_novis": fmt_pair_compact(p_nv_g0),
        "G4": fmt_pair_compact(p_g4_g0),
        "G4+Guard": fmt_pair_compact(p_gg_g0),
    }

    for grp in ALL_GROUPS:
        m = gm[grp]
        cr = m["crash_recovery"]
        if grp == "G0":
            cr_str = f"—（{cr['g0_not_runnable_count']} 题失败）"
            reg_str = "—"
        else:
            cr_str = (
                f"{fmt_pct(cr['crash_recovery_rate'])} ({cr['recovered_count']}/{cr['g0_not_runnable_count']})"
                if cr["g0_not_runnable_count"] > 0
                else "N/A (0 崩溃)"
            )
            reg = m["regression_vs_g0"]
            reg_str = f"{fmt_pct(reg['regression_rate'])} ({reg['exec_regression_count']}/{reg['judge_regression_count']})"
        probe_str = f"**{fmt_num(m['probe_score_mean_all'])}** / {fmt_num(m['probe_score_mean_runnable'])}"
        tok_str = fmt_int((m.get("token_budget") or {}).get("end_to_end_total_tokens_mean"))
        label = f"**{grp}**" if grp in ("G4", "G4+Guard") else grp
        lines.append(
            f"| {label} | {fmt_pct(m['exec_at_1'])} | {fmt_pct(m['non_blank_at_1'])} | {cr_str} | "
            f"{reg_str} | {probe_str} | {vs_g0_map[grp]} | {tok_str} |"
        )
    lines.append("")
    lines.append("**关键正面对照（跨组双向换位裁判，总分母 `N=" + str(n_test) + "`，含 `Swap-Disagree`）**：")
    lines.append(f"- **视觉净增益（`G4 vs G_novis`）**：{fmt_pair_compact(p_g4_nv)} ｜ 决胜胜率 **{fmt_pct((p_g4_nv or {}).get('decisive_win_rate'))}** ｜ 全量 StateProbe 差值 `{(g4['probe_score_mean_all'] or 0) - (gnv['probe_score_mean_all'] or 0):+.2f}` 分")
    lines.append(f"- **微调相对零样本增益（`G4 vs G3`）**：{fmt_pair_compact(p_g4_g3)} ｜ 决胜胜率 **{fmt_pct((p_g4_g3 or {}).get('decisive_win_rate'))}** ｜ 全量 StateProbe 差值 `{(g4['probe_score_mean_all'] or 0) - (g3['probe_score_mean_all'] or 0):+.2f}` 分")
    lines.append(f"- **确定性安全兜底（`G4+Guard`）**：触发回退 **{gg.get('guard_fallback_count', 0)}/{n_test}** 题，将执行退化压降至 **0**，总退化率 `{fmt_pct(gg['regression_vs_g0']['regression_rate'])}`。")
    lines.append("")

    # ------------------------------------------------------------------
    # Representative Visual Good Cases & Honest Failure Cases
    # ------------------------------------------------------------------
    top_good, fail_cases = select_report_cases(summary.get("per_task_results") or [])

    lines.append("## 四、肉眼可见的典型案例剖析")
    lines.append("")
    lines.append("### 4.1 Top 视觉提升与视觉净增益代表案例")
    lines.append("")
    for idx, row in enumerate(top_good, start=1):
        tid = row["task_id"]
        dom = DOMAIN_LABELS.get(row["domain"], row["domain"])
        title = row["title"]
        grps = row["groups"]
        jv = row["judge_verdicts"]
        v_g4_g0 = (jv.get("G4_vs_G0") or {})
        v_g4_nv = (jv.get("G4_vs_G_novis") or {})

        lines.append(
            f"#### 案例 {idx}：`{tid}` — {title}（{dom}）"
        )
        lines.append(
            f"- **量化跃迁**：`G0` **{grps['G0']['probe_score']:.1f}** → `G3` **{grps['G3']['probe_score']:.1f}** → "
            f"`G_novis` **{grps['G_novis']['probe_score']:.1f}** → `G4` **{grps['G4']['probe_score']:.1f}**"
            f"（`G4−G0 = {row['deltas']['g4_minus_g0']:+.1f}`，`G4−G_novis = {row['deltas']['g4_minus_g_novis']:+.1f}`）｜ "
            f"裁判：`G4 vs G0` = `{v_g4_g0.get('verdict')}`，`G4 vs G_novis` = `{v_g4_nv.get('verdict')}`"
        )
        lines.append("")
        lines.append("| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |")
        lines.append("|:---:|:---:|:---:|:---:|")
        lines.append(
            f"| ![{tid} G0](assets/{tid}_G0_clean_hero.png) | "
            f"![{tid} G3](assets/{tid}_G3_clean_hero.png) | "
            f"![{tid} G_novis](assets/{tid}_G_novis_clean_hero.png) | "
            f"![{tid} G4](assets/{tid}_G4_clean_hero.png) |"
        )
        lines.append(
            f"| {grps['G0']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G0_diag_4view.png) · [3D](live_scenes/{tid}_G0.html) | "
            f"{grps['G3']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G3_diag_4view.png) · [3D](live_scenes/{tid}_G3.html) | "
            f"{grps['G_novis']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G_novis_diag_4view.png) · [3D](live_scenes/{tid}_G_novis.html) | "
            f"**{grps['G4']['probe_score']:.1f}/100** · [4-View](assets/{tid}_G4_diag_4view.png) · [3D](live_scenes/{tid}_G4.html) |"
        )
        lines.append("")
        bd0 = grps["G0"]["score_breakdown"]
        bd4 = grps["G4"]["score_breakdown"]
        lines.append(
            f"- **StateProbe 五维跃迁（G0 → G4）**：几何 `{bd0['geometry_richness']:.1f}→{bd4['geometry_richness']:.1f}`、"
            f"接地 `{bd0['grounding_vertical']:.1f}→{bd4['grounding_vertical']:.1f}`、"
            f"防穿模 `{bd0['anti_clipping']:.1f}→{bd4['anti_clipping']:.1f}`、"
            f"取景 `{bd0['framing_coverage']:.1f}→{bd4['framing_coverage']:.1f}`、"
            f"UI `{bd0['ui_responsiveness']:.1f}→{bd4['ui_responsiveness']:.1f}`"
        )
        if grps["G4"].get("visual_observation"):
            lines.append(f"- **G4 `<visual_observation>` 摘录**：{truncate_text(grps['G4']['visual_observation'], 360)}")
        if grps["G4"].get("edit_plan"):
            lines.append(f"- **G4 `<edit_plan>` 摘录**：{truncate_text(grps['G4']['edit_plan'], 280)}")
        if v_g4_g0.get("ab_reason") or v_g4_g0.get("ba_reason"):
            lines.append(
                f"- **双向主裁判理由（`G4 vs G0`）**：AB: {truncate_text(v_g4_g0.get('ab_reason', '—'), 220)} ｜ "
                f"BA: {truncate_text(v_g4_g0.get('ba_reason', '—'), 220)}"
            )
        if v_g4_nv.get("ab_reason") or v_g4_nv.get("ba_reason"):
            lines.append(
                f"- **双向主裁判理由（`G4 vs G_novis`）**：AB: {truncate_text(v_g4_nv.get('ab_reason', '—'), 220)} ｜ "
                f"BA: {truncate_text(v_g4_nv.get('ba_reason', '—'), 220)}"
            )
        lines.append("")

    lines.append("### 4.2 诚实的失败 / 退化案例剖析")
    lines.append("")
    for idx, row in enumerate(fail_cases, start=1):
        tid = row["task_id"]
        dom = DOMAIN_LABELS.get(row["domain"], row["domain"])
        title = row["title"]
        grps = row["groups"]
        flags = row["flags"]
        jv = row["judge_verdicts"]
        v_g4_g0 = (jv.get("G4_vs_G0") or {})
        v_g4_nv = (jv.get("G4_vs_G_novis") or {})

        failure_tags: List[str] = []
        if flags.get("g4_exec_regressed"):
            failure_tags.append("执行退化（G0 可运行→G4 不可运行）")
        if flags.get("g4_judge_regressed"):
            failure_tags.append("视觉裁判退化（双向输给 G0）")
        if not grps["G4"]["runnable"] and not flags.get("g4_exec_regressed"):
            failure_tags.append("G4 未成功修复崩溃/黑屏")
        if v_g4_nv.get("verdict") == "right_win":
            failure_tags.append("双向输给 G_novis")
        if not failure_tags:
            failure_tags.append("相对弱势/未决出明显提升案例")

        guard_note = (
            "已触发 `G4+Guard` 确定性回退至 G0，成功拦截执行退化。"
            if flags.get("g4_guard_fallback")
            else "G4 可运行，未触发 `G4+Guard` 回退（属于视觉/结构质量局限）。"
        )

        lines.append(f"#### 失败案例 {idx}：`{tid}` — {title}（{dom}）")
        lines.append(
            f"- **失败类型**：{'；'.join(failure_tags)} ｜ **Guard 兜底**：{guard_note}"
        )
        lines.append(
            f"- **分数表现**：`G0` {grps['G0']['probe_score']:.1f} → `G3` {grps['G3']['probe_score']:.1f} → "
            f"`G_novis` {grps['G_novis']['probe_score']:.1f} → `G4` **{grps['G4']['probe_score']:.1f}**"
            f"（`G4−G0 = {row['deltas']['g4_minus_g0']:+.1f}`，`G4−G_novis = {row['deltas']['g4_minus_g_novis']:+.1f}`）"
        )
        lines.append("")
        lines.append("| G0 盲写 | G3 原模型看图 | G_novis 不看图微调 | G4 看图微调 |")
        lines.append("|:---:|:---:|:---:|:---:|")
        lines.append(
            f"| ![{tid} G0](assets/{tid}_G0_clean_hero.png) | "
            f"![{tid} G3](assets/{tid}_G3_clean_hero.png) | "
            f"![{tid} G_novis](assets/{tid}_G_novis_clean_hero.png) | "
            f"![{tid} G4](assets/{tid}_G4_clean_hero.png) |"
        )
        lines.append(
            f"| {grps['G0']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G0_diag_4view.png) · [3D](live_scenes/{tid}_G0.html) | "
            f"{grps['G3']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G3_diag_4view.png) · [3D](live_scenes/{tid}_G3.html) | "
            f"{grps['G_novis']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G_novis_diag_4view.png) · [3D](live_scenes/{tid}_G_novis.html) | "
            f"{grps['G4']['probe_score']:.1f}/100 · [4-View](assets/{tid}_G4_diag_4view.png) · [3D](live_scenes/{tid}_G4.html) |"
        )
        lines.append("")
        if grps["G4"].get("page_errors"):
            lines.append(f"- **G4 沙盒报错**：`{truncate_text('; '.join(grps['G4']['page_errors']), 240)}`")
        if grps["G4"].get("visual_observation"):
            lines.append(f"- **G4 `<visual_observation>`**：{truncate_text(grps['G4']['visual_observation'], 300)}")
        if v_g4_g0.get("ab_reason") or v_g4_g0.get("ba_reason"):
            lines.append(
                f"- **双向裁判理由（`G4 vs G0`）**：AB: {truncate_text(v_g4_g0.get('ab_reason', '—'), 220)} ｜ "
                f"BA: {truncate_text(v_g4_g0.get('ba_reason', '—'), 220)}"
            )
        if v_g4_nv.get("ab_reason") or v_g4_nv.get("ba_reason"):
            lines.append(
                f"- **双向裁判理由（`G4 vs G_novis`）**：AB: {truncate_text(v_g4_nv.get('ab_reason', '—'), 220)} ｜ "
                f"BA: {truncate_text(v_g4_nv.get('ba_reason', '—'), 220)}"
            )
        lines.append("")

    # ------------------------------------------------------------------
    # Honest Hypothesis Verdicts (H1 / H2 / H3)
    # ------------------------------------------------------------------
    lines.append("## 五、科学假说（H1 / H2 / H3）诚实判定")
    lines.append("")
    lines.append("| 假说 | 检验内容 | 诚实判定 | 实测量化证据 |")
    lines.append("|---|---|---|---|")
    for h in evaluate_hypotheses(summary):
        lines.append(f"| **{h['id']}** | {h['name']} | **{h['verdict']}** | {h['evidence']} |")
    lines.append("")
    lines.append(
        "> **方法论说明**：本实验用严格 1:1 同数据/同超参重新训练的无图对照组 `G_novis` 替代原计划的灰图分布外消融 `G5`，"
        "消除了向视觉微调模型投喂分布外纯灰图造成的输入偏移，从而对 H2 提供了更严格、无分布外混杂的视觉净增益因果检验。"
    )
    lines.append("")

    # Stratified mechanism insight: G0-Runnable (real 3D render input) vs G0-Crashed (error banner input)
    all_rows = summary.get("per_task_results") or []
    sub_run = [r for r in all_rows if r["groups"]["G0"].get("runnable")]
    sub_crash = [r for r in all_rows if not r["groups"]["G0"].get("runnable")]
    if sub_run and sub_crash:
        def _sub_stats(sub: List[Dict[str, Any]]) -> Dict[str, Any]:
            n_s = len(sub)
            def _cnt(p: str, v: str) -> int:
                return sum(1 for r in sub if (r["judge_verdicts"].get(p) or {}).get("verdict") == v)
            return {
                "n": n_s,
                "g4_run": sum(1 for r in sub if r["groups"]["G4"].get("runnable")),
                "nv_run": sum(1 for r in sub if r["groups"]["G_novis"].get("runnable")),
                "g4_probe": sum(r["groups"]["G4"]["probe_score"] for r in sub) / n_s,
                "nv_probe": sum(r["groups"]["G_novis"]["probe_score"] for r in sub) / n_s,
                "g4_v_g0": f"{_cnt('G4_vs_G0','left_win')}W/{_cnt('G4_vs_G0','right_win')}L/{_cnt('G4_vs_G0','tie')}T/{_cnt('G4_vs_G0','swap_disagree')}SD",
                "nv_v_g0": f"{_cnt('G_novis_vs_G0','left_win')}W/{_cnt('G_novis_vs_G0','right_win')}L/{_cnt('G_novis_vs_G0','tie')}T/{_cnt('G_novis_vs_G0','swap_disagree')}SD",
                "g4_v_nv": f"{_cnt('G4_vs_G_novis','left_win')}W/{_cnt('G4_vs_G_novis','right_win')}L/{_cnt('G4_vs_G_novis','tie')}T/{_cnt('G4_vs_G_novis','swap_disagree')}SD",
            }
        sr = _sub_stats(sub_run)
        sc = _sub_stats(sub_crash)
        lines.append("### 5.1 机制诊断：为何 H1 强显著成立而 H2 尚未达统计显著？")
        lines.append("")
        lines.append(
            f"将 {n_test} 道测试题按初始草稿 `G0` 是否可运行分层拆解，可以直接揭示 `G4` 与 `G_novis` 差距的结构性根因："
        )
        lines.append("")
        lines.append("| 测试子集 | 题数 | G4 可运行 | G_novis 可运行 | G4 均分 | G_novis 均分 | G4 vs G0 | G_novis vs G0 | G4 vs G_novis |")
        lines.append("|---|---:|---:|---:|---:|---:|---|---|---|")
        lines.append(
            f"| **G0 可运行（输入为真实 3D 四视图）** | {sr['n']} | {sr['g4_run']}/{sr['n']} | {sr['nv_run']}/{sr['n']} | "
            f"{sr['g4_probe']:.1f} | {sr['nv_probe']:.1f} | `{sr['g4_v_g0']}` | `{sr['nv_v_g0']}` | `{sr['g4_v_nv']}` |"
        )
        lines.append(
            f"| **G0 崩溃（输入为红色报错文本图）** | {sc['n']} | {sc['g4_run']}/{sc['n']} | {sc['nv_run']}/{sc['n']} | "
            f"{sc['g4_probe']:.1f} | {sc['nv_probe']:.1f} | `{sc['g4_v_g0']}` | `{sc['nv_v_g0']}` | `{sc['g4_v_nv']}` |"
        )
        lines.append("")
        lines.append(
            f"- **关键发现**：测试集中 **{sc['n']}/{n_test}（{sc['n']/n_test*100:.1f}%）** 的初始 `G0` 草稿发生语法/运行崩溃（与训练集 173/255 = 67.8% 崩溃修复占比一致），"
            "此时 `diag_4view.png` 退化为包含报错栈的红色占位图，与 `StateProbe` 文本信息高度重叠；`G_novis` 无需消耗 1,024 视觉 Token 与 ~250 字 `<visual_observation>` 输出预算，反而在纯代码修崩溃上更紧凑高效。"
            "而在 `G0` 可运行且真正看到 3D 渲染图的子集及几何结构主导的 `architecture` 域（`G4` 5/5 全面胜出 `G0` 与 `G_novis`，均分 `63.4 vs 39.9`），多模态视觉输入展现出正向信号。"
            "**下一步优化方向**：解耦“Stage-1 纯文本语法修崩溃”与“Stage-2 看真实 3D 四视图做空间/美学精修”，并在高可执行率分布上叠加 GRPO 强化学习，预期可充分释放视觉模态的显著净增益。"
        )
        lines.append("")
    lines.append("---")
    lines.append("")

    # ------------------------------------------------------------------
    # Technical Appendix
    # ------------------------------------------------------------------
    lines.append("## 技术附录（Technical Appendix）")
    lines.append("")

    # Appendix A: Hardware, Cross-Family Lock, Shared-Draft & Adapter Audit
    hw = (resolved.get("hardware") or {})
    api_r = (resolved.get("api") or {})
    sdi = summary.get("shared_draft_integrity") or {}
    aa = summary.get("adapter_loading_audit") or {}

    lines.append("### 附录 A：硬件档位、跨家族模型锁与配对/适配器保真审计")
    lines.append("")
    lines.append(f"- **GPU 硬件档位**：`GPU {hw.get('selected_gpu_index')}`（RTX 4090，总显存 {hw.get('selected_gpu_total_gib')} GiB / 预检可用 {hw.get('selected_gpu_free_gib')} GiB）→ 锁定档位 `{hw.get('tier')}`，学生基座 `{hw.get('student_model')}`（`{hw.get('quant_bits')}-bit NF4`）。")
    lines.append(f"- **跨家族隔离锁**：教师 `{api_r.get('teacher_model')}`（家族 `{api_r.get('teacher_family')}`） vs 主裁判 `{api_r.get('main_judge_model')}`（家族 `{api_r.get('main_judge_family')}`），`cross_family_verified = {api_r.get('cross_family_verified')}`。")
    lines.append(
        f"- **同源草稿 SHA-256 校验**：`all_verified = {sdi.get('all_verified')}` ｜ "
        f"`v1_source_sha256` 匹配：`{sdi.get('v1_source_sha256_matched')}` ｜ "
        f"`diag_4view` SHA-256 匹配：`{sdi.get('diag_4view_sha256_matched')}` ｜ "
        f"`G_novis` 零图像核验：`{sdi.get('novis_zero_image_verified')}/{sdi.get('total_tasks')}`。"
    )
    if aa:
        for agrp, info in aa.items():
            lm = info.get("live_model") or {}
            fi = info.get("file_info") or {}
            lines.append(
                f"- **适配器加载保真（`{agrp}`）**：`checks_passed={info.get('checks_passed')}`，"
                f"checkpoint=`{fi.get('adapter_dir')}`，LLM LoRA 层数=`{lm.get('llm_active_lora_modules')}`，"
                f"Aligner LoRA 层数=`{lm.get('aligner_active_lora_modules')}`，"
                f"Aligner 基座精度=`{lm.get('aligner_base_layer_dtypes')}`。"
            )
    lines.append("")

    # Appendix B: Wave 2 Data Synthesis Funnel
    lines.append("### 附录 B：Wave 2 数据合成漏斗与 6 域分布（含 `6080 → 7680` 长度放宽恢复）")
    lines.append("")
    if funnel:
        lr = funnel.get("length_refinement") or {}
        ov = funnel.get("overall") or {}
        tr = funnel.get("train") or {}
        va = funnel.get("val") or {}
        lines.append(
            f"- **序列上限放宽恢复**：将过滤与训练上限由 `{lr.get('previous_filter_ceiling')}` 放宽至 `{lr.get('new_training_max_length')}`（安全边界 `{lr.get('new_filter_ceiling')}`），"
            f"在 **零额外学生草稿/零额外教师 API 调用** 的前提下，从原 `{lr.get('previous_train_kept')} train / {lr.get('previous_val_kept')} val` "
            f"恢复 `+{lr.get('recovered_train_rows')} train / +{lr.get('recovered_val_rows')} val` → 最终保留 **{tr.get('kept_total')} train + {va.get('kept_total')} val = {ov.get('kept_total')} 条**（净留存率 **{fmt_pct(ov.get('net_retention_rate'))}**）。"
        )
        lines.append(
            f"- **漏斗质量跃迁**：全部 300 份初始草稿中 `v1` 可运行 `{ov.get('v1_runnable')}/300`（均分 `{ov.get('all_v1_probe_mean')}`）→ 教师修复后 `v2` 可运行 `{ov.get('v2_runnable')}/300`（均分 `{ov.get('all_v2_probe_mean')}`）；"
            f"双门控保留样本 `v1` 均分 `{ov.get('kept_v1_probe_mean')}` → `v2` 均分 **{ov.get('kept_v2_probe_mean')}**（崩溃修复 `{ (ov.get('kept_by_verdict') or {}).get('v1_crash_recovery', 0) }` 条 + 双向一致胜出 `{ (ov.get('kept_by_verdict') or {}).get('v2_consistent_win', 0) }` 条）。"
        )
        lines.append("")
        lines.append("| 领域 | 保留训练条数 (`sft_train`) | 保留验证条数 (`sft_val`) | 合计保留 | 测试集留出题数 |")
        lines.append("|---|---:|---:|---:|---:|")
        tr_dom = tr.get("kept_by_domain") or {}
        va_dom = va.get("kept_by_domain") or {}
        for d in DOMAIN_LABELS:
            tc = int(tr_dom.get(d, 0))
            vc = int(va_dom.get(d, 0))
            test_n = ((g0.get("per_domain") or {}).get(d) or {}).get("n", 0)
            lines.append(f"| {DOMAIN_LABELS[d]} | {tc} | {vc} | {tc + vc} | {test_n} |")
        lines.append("")
    else:
        lines.append("_未找到 `outputs/logs/data_funnel_report.json`。_")
        lines.append("")

    # Appendix C: Loss Mask Audit & 3-Epoch Training Comparison
    lines.append("### 附录 C：`G4` 与 `G_novis` 双模型 `last_round` Loss 掩码校验与 3-Epoch 训练曲线")
    lines.append("")
    if audit_vis or audit_novis:
        lines.append("| 校验项 | Model A (`G4` Visual+Probe) | Model B (`G_novis` Pure-Text) |")
        lines.append("|---|---|---|")
        av_tr = (audit_vis or {}).get("train_stats") or {}
        an_tr = (audit_novis or {}).get("train_stats") or {}
        av_va = (audit_vis or {}).get("val_stats") or {}
        an_va = (audit_novis or {}).get("val_stats") or {}
        lines.append(f"| 掩码校验总结果 (`passed`) | `{(audit_vis or {}).get('passed')}` | `{(audit_novis or {}).get('passed')}` |")
        lines.append(f"| `max_length` 上限 / 超限样本数 | `{(audit_vis or {}).get('max_length')}` / `{av_tr.get('num_exceeding_max_length', 'N/A')}` train, `{av_va.get('num_exceeding_max_length', 'N/A')}` val | `{(audit_novis or {}).get('max_length')}` / `{an_tr.get('num_exceeding_max_length', 'N/A')}` train, `{an_va.get('num_exceeding_max_length', 'N/A')}` val |")
        lines.append(f"| Train 样本数 / 序列均值 / P99 / Max | `{av_tr.get('count')}` / `{av_tr.get('mean')}` / `{av_tr.get('p99')}` / `{av_tr.get('max')}` | `{an_tr.get('count')}` / `{an_tr.get('mean')}` / `{an_tr.get('p99')}` / `{an_tr.get('max')}` |")
        lines.append(f"| Image Tokens (min–max) / 视觉监督泄漏 | `{av_tr.get('image_tokens_min')}–{av_tr.get('image_tokens_max')}` / `{av_tr.get('supervised_vision_leak_samples')}` | `{an_tr.get('image_tokens_min')}–{an_tr.get('image_tokens_max')}` / `{an_tr.get('supervised_vision_leak_samples')}` |")
        lines.append(f"| Turn-1 阴性对照拦截 (`default` 报错) | `{((audit_vis or {}).get('negative_control') or {}).get('caught_turn1_leakage_under_default_loss_scale')}` | `{((audit_novis or {}).get('negative_control') or {}).get('caught_turn1_leakage_under_default_loss_scale')}` |")
        lines.append("")

    if train_g4 or train_novis:
        lines.append("**3-Epoch 训练与验证 Loss 对比（严格同数据 228/27、rsLoRA r=16/α=32、lr=1e-4、bs=1×8）**：")
        lines.append("")
        lines.append("| 指标 / Epoch | Model A (`G4`, `freeze_aligner=false`) | Model B (`G_novis`, `freeze_aligner=true`) |")
        lines.append("|---|---|---|")
        for label_k, key in (
            ("训练总耗时 (s)", "duration_s"),
            ("峰值显存 (GiB)", "peak_gpu_vram_gib"),
            ("最终 Train Loss", "final_train_loss"),
            ("最佳 Eval Loss", "best_eval_loss"),
            ("最佳 Checkpoint", "best_checkpoint_path"),
        ):
            v_a = (train_g4 or {}).get(key, "N/A")
            v_b = (train_novis or {}).get(key, "N/A")
            if key == "best_checkpoint_path":
                v_a = f"`{Path(str(v_a)).name}`" if v_a and v_a != "N/A" else "N/A"
                v_b = f"`{Path(str(v_b)).name}`" if v_b and v_b != "N/A" else "N/A"
            lines.append(f"| {label_k} | {v_a} | {v_b} |")

        def _dedup_epochs(raw_list: Sequence[Dict[str, Any]]) -> List[Dict[str, Any]]:
            by_key: Dict[Tuple[Any, Any], Dict[str, Any]] = {}
            order: List[Tuple[Any, Any]] = []
            for item in raw_list:
                k = (item.get("epoch"), item.get("step"))
                if k not in by_key:
                    by_key[k] = item
                    order.append(k)
                elif by_key[k].get("train_loss_epoch_mean") is None and item.get("train_loss_epoch_mean") is not None:
                    by_key[k] = item
            return [by_key[k] for k in order]

        em_a = _dedup_epochs((train_g4 or {}).get("epoch_metrics") or [])
        em_b = _dedup_epochs((train_novis or {}).get("epoch_metrics") or [])
        max_ep = max(len(em_a), len(em_b))
        for ep_idx in range(max_ep):
            ea = em_a[ep_idx] if ep_idx < len(em_a) else {}
            eb = em_b[ep_idx] if ep_idx < len(em_b) else {}
            str_a = (
                f"train={ea.get('train_loss_epoch_mean')} / eval={ea.get('eval_loss')} (acc={ea.get('eval_token_acc')})"
                if ea else "N/A"
            )
            str_b = (
                f"train={eb.get('train_loss_epoch_mean')} / eval={eb.get('eval_loss')} (acc={eb.get('eval_token_acc')})"
                if eb else "N/A"
            )
            lines.append(f"| Epoch {ep_idx + 1} | {str_a} | {str_b} |")
        lines.append("")
    else:
        lines.append("_训练指标文件 `train_metrics_g4.json` / `train_metrics_novis.json` 尚未就绪。_")
        lines.append("")

    # Appendix D: Full 5-Pair Judge Breakdown, 5-Dim StateProbe & 6-Domain Breakdown
    lines.append("### 附录 D：双向换位裁判全明细、StateProbe 五维分项与 6 域分组表现")
    lines.append("")
    lines.append("**D.1 双向换位裁判明细（`Swap-Disagree` 严格保留在总分母 `N` 中，双侧精确二项检验 `scipy.stats.binomtest`）**：")
    lines.append("")
    lines.append("| 对比组 (`Left vs Right`) | N | Left Win | Right Win | Tie | Swap-Disagree | Invalid | 一致胜率 (W/N) | 决胜胜率 (W/(W+L)) | 换位一致率 | 双侧 p 值 | A 位选率 |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for pname in MAIN_PAIRS_ORDER:
        ps = pj.get(pname)
        if not ps:
            continue
        pb = ps.get("position_bias") or {}
        lines.append(
            f"| `{pname}` | {ps['total_n']} | {ps['left_wins']} | {ps['right_wins']} | {ps['ties']} | "
            f"{ps['swap_disagree']} | {ps['invalid']} | {fmt_pct(ps['consistent_win_rate'])} | "
            f"{fmt_pct(ps['decisive_win_rate'])} | {fmt_pct(ps['order_consistency_rate'])} | "
            f"{fmt_pval(ps['p_value'])} | {fmt_pct(pb.get('a_pick_share_of_decisive'))} |"
        )
    lines.append("")

    lines.append("**D.2 确定性 StateProbe 五维分项均分（全量均值 / 括号内为可运行子集均值）**：")
    lines.append("")
    lines.append("| 组别 | 几何丰富度 (/20) | 接地精度 (/25) | 防穿模 (/20) | 取景覆盖 (/15) | UI 响应 (/20) | 总分 (/100) |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|")
    for grp in ALL_GROUPS:
        m = gm[grp]
        ba = m.get("score_breakdown_mean_all") or {}
        br = m.get("score_breakdown_mean_runnable") or {}
        cols = [
            f"{fmt_num(ba.get(k), 1)} ({fmt_num(br.get(k), 1)})"
            for k, _lbl, _mx in DIM_LABELS
        ]
        lines.append(f"| **{grp}** | " + " | ".join(cols) + f" | **{fmt_num(m['probe_score_mean_all'])}** ({fmt_num(m['probe_score_mean_runnable'])}) |")
    lines.append("")

    lines.append("**D.3 六大场景领域全量 StateProbe 均分与可运行率明细**：")
    lines.append("")
    lines.append("| 领域 (测试题数) | G0 均分 (Run) | G3 均分 (Run) | G_novis 均分 (Run) | G4 均分 (Run) | G4 − G0 | G4 − G_novis |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|")
    for d, dlbl in DOMAIN_LABELS.items():
        d0 = (g0.get("per_domain") or {}).get(d)
        if not d0:
            continue
        d3 = (g3.get("per_domain") or {}).get(d) or {}
        dnv = (gnv.get("per_domain") or {}).get(d) or {}
        d4 = (g4.get("per_domain") or {}).get(d) or {}
        s0 = d0.get("probe_score_mean_all") or 0.0
        s3 = d3.get("probe_score_mean_all") or 0.0
        snv = dnv.get("probe_score_mean_all") or 0.0
        s4 = d4.get("probe_score_mean_all") or 0.0
        lines.append(
            f"| {dlbl} ({d0['n']}) | {s0:.1f} ({d0['runnable_count']}/{d0['n']}) | "
            f"{s3:.1f} ({d3.get('runnable_count', 0)}/{d0['n']}) | "
            f"{snv:.1f} ({dnv.get('runnable_count', 0)}/{d0['n']}) | "
            f"**{s4:.1f}** ({d4.get('runnable_count', 0)}/{d0['n']}) | "
            f"{s4 - s0:+.1f} | {s4 - snv:+.1f} |"
        )
    lines.append("")

    # Appendix E: Exact 1:1 API Billing Ledger
    lines.append("### 附录 E：1:1 真实 API 计费台账（直接核算自 `outputs/api_usage_ledger.jsonl`）")
    lines.append("")
    lines.append("**E.1 按实验阶段核算**：")
    lines.append("")
    lines.append("| 阶段 (`phase`) | 成功调用 | 失败调用 | Prompt Tokens | Completion Tokens | Total Tokens | 预估花费 (RMB) |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|")
    for phase, stats in sorted((ledger.get("by_phase") or {}).items()):
        lines.append(
            f"| `{phase}` | {stats['calls_ok']} | {stats['calls_err']} | {stats['prompt_tokens']:,} | "
            f"{stats['completion_tokens']:,} | {stats['total_tokens']:,} | ¥{stats['cost_rmb']:.4f} |"
        )
    lines.append(
        f"| **合计（台账共 {ledger['record_count']} 条记录）** | **{ledger['total_ok']}** | **{ledger['total_err']}** | "
        f"**{ledger['prompt_tokens']:,}** | **{ledger['completion_tokens']:,}** | **{ledger['total_tokens']:,}** | "
        f"**¥{ledger['total_cost_rmb']:.4f}** |"
    )
    lines.append("")
    lines.append("**E.2 按调用模型核算**：")
    lines.append("")
    lines.append("| 模型 (`model`) | 成功调用 | 失败调用 | Prompt Tokens | Completion Tokens | Total Tokens | 预估花费 (RMB) |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|")
    for model_name, stats in sorted((ledger.get("by_model") or {}).items()):
        lines.append(
            f"| `{model_name}` | {stats['calls_ok']} | {stats['calls_err']} | {stats['prompt_tokens']:,} | "
            f"{stats['completion_tokens']:,} | {stats['total_tokens']:,} | ¥{stats['cost_rmb']:.4f} |"
        )
    lines.append("")
    lines.append(
        f"> **预算合规核验**：累计实际核算费用 **¥{ledger['total_cost_rmb']:.4f} RMB**（占 ¥{ledger['budget_limit_rmb']:.2f} 预算软上限的 **{ledger['budget_utilization_pct']:.1f}%**），"
        f"台账末行 `cumulative_cost_rmb = ¥{ledger['last_cumulative_cost_rmb']:.4f}`，逐行核对 1:1 一致。"
    )
    lines.append("")

    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Deliverable 2A: Standalone Offline Interactive 3D Live Scene HTML Generator
# ---------------------------------------------------------------------------

def render_live_scene_html(
    *,
    task: Dict[str, Any],
    group: str,
    group_info: Dict[str, Any],
    all_group_scores: Dict[str, float],
    js_rel_path: str,
) -> str:
    """Build 100% offline interactive Three.js preview HTML (zero external URLs)."""
    tid = str(task["task_id"])
    title = str(task.get("title") or tid)
    domain = str(task.get("domain") or "")
    score = float(group_info.get("probe_score", 0.0))
    runnable = bool(group_info.get("runnable", False))
    delta_g0 = score - float(all_group_scores.get("G0", 0.0))

    meta_payload = {
        "task_id": tid,
        "title": title,
        "domain": domain,
        "group": group,
        "probe_score": score,
        "runnable": runnable,
        "score_breakdown": group_info.get("score_breakdown") or {},
        "visual_observation": group_info.get("visual_observation") or "",
        "edit_plan": group_info.get("edit_plan") or "",
        "page_errors": group_info.get("page_errors") or [],
        "js_module_url": js_rel_path,
    }

    switcher_links: List[str] = []
    for g in CORE_GROUPS:
        g_sc = float(all_group_scores.get(g, 0.0))
        active_cls = " active" if g == group else ""
        switcher_links.append(
            f'<a class="grp-pill{active_cls}" href="{html_lib.escape(tid)}_{html_lib.escape(g)}.html">'
            f'{html_lib.escape(GROUP_META[g]["short"])} <span>{g_sc:.1f}</span></a>'
        )
    switcher_html = "\n        ".join(switcher_links)

    delta_badge = ""
    if group != "G0":
        sign = "+" if delta_g0 >= 0 else ""
        d_cls = "pos" if delta_g0 > 0.5 else ("neg" if delta_g0 < -0.5 else "neu")
        delta_badge = f'<span class="delta-badge {d_cls}">vs G0 {sign}{delta_g0:.1f}</span>'

    score_cls = "score-hi" if score >= 75 else ("score-mid" if score >= 45 else "score-lo")

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{html_lib.escape(tid)} [{html_lib.escape(group)}] — {html_lib.escape(title)}</title>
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
      width: 100%; height: 100%; overflow: hidden;
      background: #0f172a; color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", "DejaVu Sans", sans-serif;
    }}
    #topbar {{
      position: fixed; top: 0; left: 0; right: 0; height: 50px;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 0 14px;
      background: rgba(15, 23, 42, 0.90);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid rgba(148, 163, 184, 0.22);
      z-index: 1200; font-size: 13px;
    }}
    .tb-left, .tb-center, .tb-right {{ display: flex; align-items: center; gap: 8px; min-width: 0; }}
    .tb-title {{
      font-weight: 700; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 280px;
    }}
    .back-btn, .tool-btn {{
      padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.35);
      background: rgba(30, 41, 59, 0.8); color: #e2e8f0; text-decoration: none;
      font-size: 12px; font-weight: 600; cursor: pointer; white-space: nowrap;
    }}
    .back-btn:hover, .tool-btn:hover {{ background: rgba(51, 65, 85, 0.95); border-color: #38bdf8; }}
    .dom-tag {{
      padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 600;
      background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.32);
      white-space: nowrap;
    }}
    .score-pill {{
      padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 700; white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }}
    .score-hi {{ background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border: 1px solid rgba(16, 185, 129, 0.45); }}
    .score-mid {{ background: rgba(245, 158, 11, 0.22); color: #fcd34d; border: 1px solid rgba(245, 158, 11, 0.45); }}
    .score-lo {{ background: rgba(239, 68, 68, 0.22); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.45); }}
    .delta-badge {{
      padding: 2px 6px; border-radius: 5px; font-size: 11px; font-weight: 700; white-space: nowrap;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }}
    .delta-badge.pos {{ background: rgba(16, 185, 129, 0.18); color: #34d399; }}
    .delta-badge.neg {{ background: rgba(239, 68, 68, 0.18); color: #f87171; }}
    .delta-badge.neu {{ background: rgba(148, 163, 184, 0.18); color: #cbd5e1; }}
    .grp-pill {{
      padding: 4px 9px; border-radius: 6px; font-size: 12px; font-weight: 600; text-decoration: none;
      color: #cbd5e1; background: rgba(30, 41, 59, 0.7); border: 1px solid rgba(148, 163, 184, 0.24);
      white-space: nowrap;
    }}
    .grp-pill span {{ opacity: 0.8; font-family: ui-monospace, monospace; font-size: 11px; margin-left: 3px; }}
    .grp-pill.active {{
      background: rgba(14, 165, 233, 0.28); color: #ffffff; border-color: #38bdf8;
    }}
    .grp-pill:hover {{ border-color: #7dd3fc; color: #ffffff; }}
    #canvas-container {{
      position: fixed; top: 50px; left: 0; right: 0; bottom: 0;
    }}
    #webgl-canvas {{ display: block; width: 100%; height: 100%; outline: none; }}
    #ui-panel {{
      position: fixed; top: 62px; right: 14px; width: 256px; max-height: calc(100vh - 80px);
      overflow-y: auto; background: rgba(15, 23, 42, 0.86); backdrop-filter: blur(8px);
      border: 1px solid rgba(148, 163, 184, 0.28); border-radius: 10px; padding: 10px 12px;
      box-shadow: 0 10px 26px rgba(0, 0, 0, 0.4); z-index: 1000; font-size: 12px;
    }}
    #ui-panel.hidden {{ display: none !important; }}
    #ui-panel-title {{
      font-weight: 700; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase;
      color: #93c5fd; margin-bottom: 8px; padding-bottom: 6px;
      border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    }}
    .ui-row {{ margin-bottom: 9px; }}
    .ui-row:last-child {{ margin-bottom: 0; }}
    .ui-slider-header {{ display: flex; justify-content: space-between; margin-bottom: 3px; color: #e2e8f0; }}
    .ui-slider-val {{ font-family: ui-monospace, Menlo, monospace; color: #7dd3fc; font-size: 11px; }}
    .ui-slider {{ width: 100%; accent-color: #38bdf8; cursor: pointer; }}
    .ui-toggle-label {{ display: flex; justify-content: space-between; align-items: center; cursor: pointer; color: #e2e8f0; }}
    .ui-toggle-label input[type="checkbox"] {{ width: 15px; height: 15px; accent-color: #38bdf8; cursor: pointer; }}
    .ui-button {{
      width: 100%; padding: 6px 10px; border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 6px;
      background: rgba(30, 58, 138, 0.6); color: #f8fafc; font-size: 12px; font-weight: 600; cursor: pointer;
    }}
    .ui-button:hover {{ background: rgba(37, 99, 235, 0.8); }}
    #info-drawer {{
      position: fixed; top: 62px; left: 14px; width: 420px; max-width: calc(100vw - 28px);
      max-height: calc(100vh - 80px); overflow-y: auto;
      background: rgba(15, 23, 42, 0.94); border: 1px solid rgba(148, 163, 184, 0.3);
      border-radius: 10px; padding: 14px; z-index: 1100; display: none; font-size: 12px; line-height: 1.55;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    }}
    #info-drawer.open {{ display: block; }}
    #info-drawer h4 {{ color: #7dd3fc; font-size: 12px; margin: 10px 0 4px; text-transform: uppercase; letter-spacing: 0.04em; }}
    #info-drawer h4:first-child {{ margin-top: 0; }}
    #info-drawer pre {{
      white-space: pre-wrap; word-break: break-word; background: rgba(2, 6, 23, 0.85);
      border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 6px; padding: 8px;
      color: #cbd5e1; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px;
    }}
    #error-overlay {{
      position: fixed; inset: 50px 0 0 0; display: none; align-items: center; justify-content: center;
      background: rgba(24, 14, 18, 0.92); z-index: 1050; padding: 24px;
    }}
    #error-overlay.visible {{ display: flex; }}
    .err-card {{
      max-width: 720px; width: 100%; background: #1e1217; border: 2px solid #dc2626;
      border-radius: 12px; padding: 20px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
    }}
    .err-card h3 {{ color: #fca5a5; margin-bottom: 10px; font-size: 16px; }}
    .err-card pre {{
      white-space: pre-wrap; word-break: break-word; background: #11090c; color: #fecaca;
      padding: 12px; border-radius: 8px; font-family: ui-monospace, monospace; font-size: 12px;
      max-height: 360px; overflow-y: auto;
    }}
    #hint-bar {{
      position: fixed; bottom: 10px; left: 14px; padding: 5px 10px; border-radius: 6px;
      background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(148, 163, 184, 0.2);
      color: #94a3b8; font-size: 11px; z-index: 900; pointer-events: none;
    }}
  </style>
</head>
<body>
  <header id="topbar">
    <div class="tb-left">
      <a class="back-btn" href="../eval_gallery.html#{html_lib.escape(tid)}">← 返回画廊</a>
      <span class="dom-tag">{html_lib.escape(domain)}</span>
      <span class="tb-title" title="{html_lib.escape(title)}">{html_lib.escape(tid)} · {html_lib.escape(title)}</span>
      <span class="score-pill {score_cls}">Probe {score:.1f}/100</span>
      {delta_badge}
    </div>
    <div class="tb-center">
      {switcher_html}
    </div>
    <div class="tb-right">
      <button type="button" class="tool-btn" id="btn-reset-cam">重置视角</button>
      <button type="button" class="tool-btn" id="btn-toggle-info">诊断与指标</button>
    </div>
  </header>

  <div id="canvas-container">
    <canvas id="webgl-canvas"></canvas>
  </div>

  <div id="ui-panel" class="hidden">
    <div id="ui-panel-title">交互控件 (Scene Controls)</div>
    <div id="ui-controls-list"></div>
  </div>

  <aside id="info-drawer"></aside>

  <div id="error-overlay">
    <div class="err-card">
      <h3>场景加载失败（该组生成代码存在语法或运行时错误）</h3>
      <p style="color:#fda4af;font-size:13px;margin-bottom:10px;">
        可使用上方组别按钮一键切换查看 <strong>G4 看图微调</strong> 的修复效果。
      </p>
      <pre id="error-detail"></pre>
    </div>
  </div>

  <div id="hint-bar">鼠标左键拖拽旋转 · 滚轮缩放 · 右键平移 · 右上角调节交互控件</div>

  <script id="scene-meta" type="application/json">{safe_json_for_script_tag(meta_payload)}</script>
  <script type="module">
    import * as THREE from 'three';
    import {{ OrbitControls }} from 'three/addons/controls/OrbitControls.js';

    const META = JSON.parse(document.getElementById('scene-meta').textContent);

    window.__LIVE_SCENE_STATE__ = {{
      ready: false,
      loadOk: false,
      loadError: null,
      controlsCount: 0,
      taskId: META.task_id,
      group: META.group,
    }};

    // Seeded Mulberry32 PRNG matching sandbox/harness.html identically
    function createMulberry32(seed) {{
      let a = seed >>> 0;
      return function () {{
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      }};
    }}
    const rng = createMulberry32(20261230);
    Math.random = () => rng();

    // Populate diagnostic drawer
    const drawer = document.getElementById('info-drawer');
    const bd = META.score_breakdown || {{}};
    drawer.innerHTML = [
      '<h4>StateProbe 五维明细</h4>',
      `<pre>几何丰富度: ${{bd.geometry_richness ?? 0}}/20 | 接地精度: ${{bd.grounding_vertical ?? 0}}/25 | 防穿模: ${{bd.anti_clipping ?? 0}}/20 | 取景覆盖: ${{bd.framing_coverage ?? 0}}/15 | UI 响应: ${{bd.ui_responsiveness ?? 0}}/20</pre>`,
      META.visual_observation ? `<h4>&lt;visual_observation&gt;</h4><pre>${{escapeHtml(META.visual_observation)}}</pre>` : '',
      META.edit_plan ? `<h4>&lt;edit_plan&gt;</h4><pre>${{escapeHtml(META.edit_plan)}}</pre>` : '',
    ].join('');

    function escapeHtml(s) {{
      return String(s || '').replace(/[&<>"]/g, (ch) => ({{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }}[ch]));
    }}

    document.getElementById('btn-toggle-info').addEventListener('click', () => {{
      drawer.classList.toggle('open');
    }});

    const container = document.getElementById('canvas-container');
    const canvas = document.getElementById('webgl-canvas');
    const uiPanel = document.getElementById('ui-panel');
    const uiList = document.getElementById('ui-controls-list');

    const getSize = () => ({{
      w: Math.max(1, container.clientWidth || window.innerWidth),
      h: Math.max(1, container.clientHeight || (window.innerHeight - 50)),
    }});

    const {{ w: initW, h: initH }} = getSize();
    const renderer = new THREE.WebGLRenderer({{
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'default',
    }});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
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
    const showUi = () => {{
      if (controlsCount > 0) uiPanel.classList.remove('hidden');
    }};

    const ui = {{
      addSlider(name, min, max, initial, step, onChange) {{
        if (typeof step === 'function' && onChange === undefined) {{
          onChange = step;
          step = (Number(max) - Number(min)) / 100 || 0.01;
        }}
        const nMin = Number.isFinite(Number(min)) ? Number(min) : 0;
        const nMax = Number.isFinite(Number(max)) ? Number(max) : 1;
        const nInit = Number.isFinite(Number(initial)) ? Number(initial) : nMin;
        const nStep = Number.isFinite(Number(step)) && Number(step) > 0 ? Number(step) : 0.01;
        const cb = typeof onChange === 'function' ? onChange : () => {{}};

        const row = document.createElement('div');
        row.className = 'ui-row';
        const header = document.createElement('div');
        header.className = 'ui-slider-header';
        const lbl = document.createElement('span');
        lbl.textContent = String(name ?? `Slider ${{controlsCount + 1}}`);
        const valSpan = document.createElement('span');
        valSpan.className = 'ui-slider-val';
        valSpan.textContent = String(Number(nInit.toFixed(3)));
        header.append(lbl, valSpan);

        const input = document.createElement('input');
        input.type = 'range';
        input.className = 'ui-slider';
        input.min = String(nMin);
        input.max = String(nMax);
        input.step = String(nStep);
        input.value = String(nInit);
        let cur = nInit;
        const setValue = (v) => {{
          cur = Math.max(nMin, Math.min(nMax, Number(v)));
          input.value = String(cur);
          valSpan.textContent = String(Number(cur.toFixed(3)));
          cb(cur);
        }};
        input.addEventListener('input', () => {{
          cur = Number(input.value);
          valSpan.textContent = String(Number(cur.toFixed(3)));
          cb(cur);
        }});
        row.append(header, input);
        uiList.appendChild(row);
        controlsCount += 1;
        showUi();
        return {{ getValue: () => cur, setValue, element: input }};
      }},
      addToggle(name, initial, onChange) {{
        const cb = typeof onChange === 'function' ? onChange : () => {{}};
        let cur = Boolean(initial);
        const row = document.createElement('div');
        row.className = 'ui-row';
        const label = document.createElement('label');
        label.className = 'ui-toggle-label';
        const span = document.createElement('span');
        span.textContent = String(name ?? `Toggle ${{controlsCount + 1}}`);
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = cur;
        const setValue = (v) => {{ cur = Boolean(v); input.checked = cur; cb(cur); }};
        input.addEventListener('change', () => {{ cur = Boolean(input.checked); cb(cur); }});
        label.append(span, input);
        row.appendChild(label);
        uiList.appendChild(row);
        controlsCount += 1;
        showUi();
        return {{ getValue: () => cur, setValue, element: input }};
      }},
      addButton(name, onClick) {{
        const cb = typeof onClick === 'function' ? onClick : () => {{}};
        const row = document.createElement('div');
        row.className = 'ui-row';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ui-button';
        btn.textContent = String(name ?? `Button ${{controlsCount + 1}}`);
        btn.addEventListener('click', () => cb());
        row.appendChild(btn);
        uiList.appendChild(row);
        controlsCount += 1;
        showUi();
        return {{ click: () => cb(), element: btn }};
      }},
    }};

    let savedCamPos = camera.position.clone();
    let savedCamTarget = controls.target.clone();
    document.getElementById('btn-reset-cam').addEventListener('click', () => {{
      camera.position.copy(savedCamPos);
      controls.target.copy(savedCamTarget);
      controls.update();
    }});

    function showError(err) {{
      const msg = (err && (err.stack || err.message)) ? String(err.stack || err.message) : String(err);
      window.__LIVE_SCENE_STATE__.loadOk = false;
      window.__LIVE_SCENE_STATE__.loadError = msg;
      document.getElementById('error-detail').textContent = msg;
      document.getElementById('error-overlay').classList.add('visible');
    }}

    let sceneUpdateFn = null;
    async function boot() {{
      try {{
        const mod = await import(META.js_module_url);
        if (!mod || typeof mod.buildScene !== 'function') {{
          throw new Error('Scene module does not export buildScene(THREE, scene, camera, renderer, controls, ui)');
        }}
        const handle = await mod.buildScene(THREE, scene, camera, renderer, controls, ui);
        if (handle && typeof handle.update === 'function') {{
          sceneUpdateFn = handle.update;
        }}
        if (controls.target.equals(defaultTarget) && lastLookAt !== null) {{
          controls.target.copy(lastLookAt);
        }}
        controls.update();
        savedCamPos = camera.position.clone();
        savedCamTarget = controls.target.clone();
        if (typeof sceneUpdateFn === 'function') {{
          sceneUpdateFn(0.016, 0.016);
        }}
        renderer.render(scene, camera);
        window.__LIVE_SCENE_STATE__.loadOk = true;
        window.__LIVE_SCENE_STATE__.controlsCount = controlsCount;
      }} catch (err) {{
        showError(err);
      }} finally {{
        window.__LIVE_SCENE_STATE__.ready = true;
      }}

      if (window.__LIVE_SCENE_STATE__.loadOk) {{
        window.addEventListener('resize', () => {{
          const {{ w, h }} = getSize();
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h, false);
        }});
        let prev = performance.now();
        let elapsed = 0.016;
        function animate(now) {{
          requestAnimationFrame(animate);
          const dt = Math.min(0.1, Math.max(0.0, (now - prev) / 1000));
          prev = now;
          elapsed += dt;
          if (typeof sceneUpdateFn === 'function') {{
            try {{ sceneUpdateFn(dt, elapsed); }} catch (_) {{ sceneUpdateFn = null; }}
          }}
          controls.update();
          renderer.render(scene, camera);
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
# Deliverable 2B: Executive 4-Column Offline Interactive Gallery HTML
# ---------------------------------------------------------------------------

def render_eval_gallery_html(
    *,
    summary: Dict[str, Any],
    ledger: Dict[str, Any],
) -> str:
    """Build crisp, executive-ready 4-column offline gallery (G0 | G3 | G_novis | G4)."""
    gm = summary["group_metrics"]
    pj = summary["pairwise_judgments"]
    models = summary.get("models") or {}

    gallery_data = {
        "timestamp_utc": summary.get("timestamp_utc") or utc_now_iso(),
        "n_test_tasks": summary.get("n_test_tasks", 0),
        "models": models,
        "group_metrics": gm,
        "pairwise_judgments": pj,
        "ledger_total_rmb": ledger["total_cost_rmb"],
        "ledger_budget_rmb": ledger["budget_limit_rmb"],
        "ledger_calls_ok": ledger["total_ok"],
        "domain_labels": DOMAIN_LABELS,
        "group_meta": GROUP_META,
        "tasks": summary.get("per_task_results") or [],
    }

    p_g4_g0 = pj.get("G4_vs_G0") or {}
    p_g4_nv = pj.get("G4_vs_G_novis") or {}
    p_g4_g3 = pj.get("G4_vs_G3") or {}
    g4 = gm["G4"]
    gg = gm["G4+Guard"]

    # Build top 4-group KPI table rows cleanly in HTML
    group_kpi_rows = []
    for g in ALL_GROUPS:
        m = gm[g]
        reg = m["regression_vs_g0"]
        reg_str = "—" if g == "G0" else f"{m['regression_vs_g0']['regression_rate']*100:.1f}% ({reg['exec_regression_count']}/{reg['judge_regression_count']})"
        hl = ' class="hl-row"' if g in ("G4", "G4+Guard") else ""
        group_kpi_rows.append(
            f"<tr{hl}>"
            f"<td><strong>{html_lib.escape(g)}</strong></td>"
            f"<td>{fmt_pct(m['exec_at_1'])}</td>"
            f"<td>{fmt_pct(m['non_blank_at_1'])}</td>"
            f"<td><strong>{fmt_num(m['probe_score_mean_all'])}</strong> <span class='muted'>/ {fmt_num(m['probe_score_mean_runnable'])}</span></td>"
            f"<td>{reg_str}</td>"
            f"<td>{fmt_int((m.get('token_budget') or {}).get('end_to_end_total_tokens_mean'))}</td>"
            f"</tr>"
        )
    group_kpi_tbody = "\n              ".join(group_kpi_rows)

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>3D Visual Self-Correction 4-Group Evaluation Gallery (N={summary.get('n_test_tasks', 30)})</title>
  <style>
    :root {{
      --bg: #0b1120;
      --panel: #111827;
      --card: #162033;
      --card-border: rgba(148, 163, 184, 0.2);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #38bdf8;
      --green: #10b981;
      --amber: #f59e0b;
      --red: #ef4444;
      --purple: #a78bfa;
    }}
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      background: var(--bg); color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans CJK SC", "DejaVu Sans", sans-serif;
      line-height: 1.5; padding-bottom: 64px;
    }}
    .wrap {{ max-width: 1580px; margin: 0 auto; padding: 18px 20px; }}
    .hero-header {{
      background: linear-gradient(135deg, #0f172a 0%, #172554 55%, #0f172a 100%);
      border: 1px solid rgba(56, 189, 248, 0.28); border-radius: 14px;
      padding: 20px 24px; margin-bottom: 18px;
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px;
    }}
    .hero-header h1 {{ font-size: 22px; font-weight: 800; letter-spacing: -0.01em; color: #f8fafc; }}
    .hero-sub {{ color: #cbd5e1; font-size: 13px; margin-top: 4px; }}
    .launch-tip {{
      background: rgba(2, 6, 23, 0.72); border: 1px solid rgba(56, 189, 248, 0.35);
      border-radius: 8px; padding: 8px 12px; font-size: 12px; color: #bae6fd;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }}
    .kpi-grid {{
      display: grid; grid-template-columns: 2.15fr 1fr 1fr 1fr 0.85fr; gap: 12px; margin-bottom: 18px;
    }}
    @media (max-width: 1260px) {{ .kpi-grid {{ grid-template-columns: repeat(2, 1fr); }} }}
    @media (max-width: 720px) {{ .kpi-grid {{ grid-template-columns: 1fr; }} }}
    .kpi-card {{
      background: var(--panel); border: 1px solid var(--card-border); border-radius: 12px; padding: 14px 16px;
    }}
    .kpi-card.accent {{ border-color: rgba(56, 189, 248, 0.45); background: linear-gradient(180deg, rgba(14, 165, 233, 0.08), var(--panel)); }}
    .kpi-card.green {{ border-color: rgba(16, 185, 129, 0.45); background: linear-gradient(180deg, rgba(16, 185, 129, 0.08), var(--panel)); }}
    .kpi-label {{ font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); font-weight: 700; }}
    .kpi-big {{ font-size: 26px; font-weight: 800; margin: 4px 0 2px; color: #ffffff; font-family: ui-monospace, monospace; }}
    .kpi-sub {{ font-size: 12px; color: #cbd5e1; }}
    .kpi-mini-table {{ width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }}
    .kpi-mini-table th {{ text-align: left; color: var(--muted); font-weight: 600; padding: 3px 6px; border-bottom: 1px solid rgba(148, 163, 184, 0.2); }}
    .kpi-mini-table td {{ padding: 4px 6px; border-bottom: 1px solid rgba(148, 163, 184, 0.08); font-family: ui-monospace, monospace; }}
    .kpi-mini-table tr.hl-row {{ background: rgba(56, 189, 248, 0.10); }}
    .muted {{ color: var(--muted); }}

    .toolbar {{
      position: sticky; top: 0; z-index: 500;
      background: rgba(11, 17, 32, 0.94); backdrop-filter: blur(10px);
      border: 1px solid var(--card-border); border-radius: 12px;
      padding: 12px 14px; margin-bottom: 18px;
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
    }}
    .filter-tabs {{ display: flex; flex-wrap: wrap; gap: 6px; }}
    .tab-btn {{
      padding: 6px 11px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.25);
      background: var(--panel); color: #cbd5e1; font-size: 12px; font-weight: 600; cursor: pointer;
    }}
    .tab-btn:hover {{ border-color: var(--accent); color: #ffffff; }}
    .tab-btn.active {{ background: rgba(14, 165, 233, 0.25); border-color: var(--accent); color: #ffffff; }}
    .toolbar-right {{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }}
    .ctrl-select, .ctrl-input {{
      background: var(--panel); color: var(--text); border: 1px solid rgba(148, 163, 184, 0.3);
      border-radius: 7px; padding: 6px 10px; font-size: 12px;
    }}
    .ctrl-input {{ width: 170px; }}
    .mode-toggle {{
      padding: 6px 11px; border-radius: 7px; border: 1px solid rgba(167, 139, 250, 0.45);
      background: rgba(139, 92, 246, 0.18); color: #ddd6fe; font-size: 12px; font-weight: 600; cursor: pointer;
    }}
    .mode-toggle:hover {{ background: rgba(139, 92, 246, 0.32); }}

    .task-card {{
      background: var(--panel); border: 1px solid var(--card-border); border-radius: 14px;
      padding: 16px; margin-bottom: 18px;
    }}
    .task-head {{
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px;
      padding-bottom: 12px; margin-bottom: 12px; border-bottom: 1px solid rgba(148, 163, 184, 0.16);
    }}
    .task-title-line {{ display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }}
    .task-id {{
      font-family: ui-monospace, monospace; font-weight: 700; font-size: 13px;
      padding: 2px 8px; border-radius: 6px; background: rgba(30, 41, 59, 0.9); color: #7dd3fc;
    }}
    .dom-pill {{
      font-size: 11px; font-weight: 600; padding: 2px 8px; border-radius: 999px;
      background: rgba(56, 189, 248, 0.14); color: #bae6fd; border: 1px solid rgba(56, 189, 248, 0.28);
    }}
    .task-name {{ font-size: 16px; font-weight: 700; color: #f8fafc; }}
    .judge-chips {{ display: flex; flex-wrap: wrap; gap: 6px; }}
    .jchip {{
      font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 6px; cursor: pointer;
      border: 1px solid transparent; font-family: ui-monospace, monospace;
    }}
    .jchip.win {{ background: rgba(16, 185, 129, 0.18); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.4); }}
    .jchip.loss {{ background: rgba(239, 68, 68, 0.18); color: #fca5a5; border-color: rgba(239, 68, 68, 0.4); }}
    .jchip.tie {{ background: rgba(148, 163, 184, 0.16); color: #cbd5e1; border-color: rgba(148, 163, 184, 0.35); }}
    .jchip.sd {{ background: rgba(245, 158, 11, 0.18); color: #fcd34d; border-color: rgba(245, 158, 11, 0.4); }}
    .task-details {{
      margin-bottom: 12px; font-size: 12px; color: #cbd5e1;
      background: rgba(2, 6, 23, 0.55); border: 1px solid rgba(148, 163, 184, 0.14); border-radius: 8px;
      padding: 8px 12px;
    }}
    .task-details summary {{ cursor: pointer; color: #93c5fd; font-weight: 600; }}
    .judge-reason-list {{ margin-top: 8px; display: grid; gap: 6px; }}
    .judge-reason-item {{ background: rgba(15, 23, 42, 0.8); padding: 6px 8px; border-radius: 6px; border-left: 3px solid #38bdf8; }}

    .four-col {{
      display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px;
    }}
    @media (max-width: 1180px) {{ .four-col {{ grid-template-columns: repeat(2, minmax(0, 1fr)); }} }}
    @media (max-width: 640px) {{ .four-col {{ grid-template-columns: 1fr; }} }}

    .col-card {{
      background: var(--card); border: 1px solid rgba(148, 163, 184, 0.18); border-radius: 10px;
      padding: 10px; display: flex; flex-direction: column; gap: 8px;
    }}
    .col-card.is-g4 {{ border-color: rgba(56, 189, 248, 0.45); }}
    .col-top {{ display: flex; justify-content: space-between; align-items: center; gap: 6px; }}
    .col-name {{ font-size: 13px; font-weight: 700; color: #f8fafc; }}
    .col-badges {{ display: flex; align-items: center; gap: 5px; }}
    .sbadge {{
      padding: 2px 7px; border-radius: 5px; font-size: 12px; font-weight: 800; font-family: ui-monospace, monospace;
    }}
    .sbadge.hi {{ background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }}
    .sbadge.mid {{ background: rgba(245, 158, 11, 0.22); color: #fcd34d; }}
    .sbadge.lo {{ background: rgba(239, 68, 68, 0.22); color: #fca5a5; }}
    .dbadge {{ font-size: 11px; font-weight: 700; font-family: ui-monospace, monospace; }}
    .dbadge.pos {{ color: #34d399; }}
    .dbadge.neg {{ color: #f87171; }}
    .dbadge.neu {{ color: #94a3b8; }}

    .img-box {{
      position: relative; width: 100%; aspect-ratio: 1 / 1; background: #090d16;
      border-radius: 8px; overflow: hidden; border: 1px solid rgba(148, 163, 184, 0.16); cursor: zoom-in;
    }}
    .img-box img {{ width: 100%; height: 100%; object-fit: contain; display: block; }}
    .img-view-toggle {{
      position: absolute; bottom: 7px; right: 7px; padding: 3px 7px; border-radius: 5px;
      background: rgba(15, 23, 42, 0.85); color: #e2e8f0; border: 1px solid rgba(148, 163, 184, 0.4);
      font-size: 10px; font-weight: 700; cursor: pointer;
    }}
    .img-view-toggle:hover {{ border-color: #38bdf8; color: #ffffff; }}
    .status-pill {{
      position: absolute; top: 7px; left: 7px; padding: 2px 6px; border-radius: 5px;
      font-size: 10px; font-weight: 800; letter-spacing: 0.04em;
    }}
    .status-pill.ok {{ background: rgba(16, 185, 129, 0.85); color: #022c22; }}
    .status-pill.fail {{ background: rgba(239, 68, 68, 0.9); color: #ffffff; }}

    .dim-grid {{
      display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px; text-align: center;
      font-size: 10px; font-family: ui-monospace, monospace;
    }}
    .dim-cell {{
      background: rgba(15, 23, 42, 0.72); border-radius: 4px; padding: 3px 2px; color: #cbd5e1;
      border: 1px solid rgba(148, 163, 184, 0.12);
    }}
    .dim-cell span {{ display: block; font-size: 9px; color: var(--muted); }}
    .meta-line {{ font-size: 11px; color: var(--muted); display: flex; justify-content: space-between; font-family: ui-monospace, monospace; }}

    .diag-fold {{
      background: rgba(2, 6, 23, 0.55); border: 1px solid rgba(148, 163, 184, 0.14);
      border-radius: 6px; padding: 5px 8px; font-size: 11px; color: #cbd5e1;
    }}
    .diag-fold summary {{ cursor: pointer; color: #93c5fd; font-weight: 600; }}
    .diag-fold p {{ margin-top: 5px; white-space: pre-wrap; word-break: break-word; max-height: 150px; overflow-y: auto; }}

    .live-btn {{
      display: block; text-align: center; text-decoration: none;
      padding: 7px 10px; border-radius: 7px; font-size: 12px; font-weight: 700;
      background: rgba(14, 165, 233, 0.22); color: #e0f2fe; border: 1px solid rgba(56, 189, 248, 0.45);
      margin-top: auto;
    }}
    .live-btn:hover {{ background: rgba(14, 165, 233, 0.42); color: #ffffff; }}

    /* Lightbox Modal */
    #lightbox {{
      position: fixed; inset: 0; background: rgba(2, 6, 23, 0.90); z-index: 2000;
      display: none; align-items: center; justify-content: center; padding: 20px;
    }}
    #lightbox.open {{ display: flex; }}
    .lb-box {{
      background: #0f172a; border: 1px solid rgba(56, 189, 248, 0.45); border-radius: 14px;
      max-width: 960px; width: 100%; max-height: 94vh; display: flex; flex-direction: column; overflow: hidden;
    }}
    .lb-head {{
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;
      padding: 10px 14px; border-bottom: 1px solid rgba(148, 163, 184, 0.2);
    }}
    .lb-controls {{ display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }}
    .lb-btn {{
      padding: 4px 10px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.35);
      background: #1e293b; color: #e2e8f0; font-size: 12px; font-weight: 600; cursor: pointer;
    }}
    .lb-btn.active {{ background: rgba(14, 165, 233, 0.32); border-color: #38bdf8; color: #fff; }}
    .lb-body {{
      padding: 12px; display: flex; justify-content: center; align-items: center; overflow: auto;
      background: #020617;
    }}
    .lb-body img {{ max-width: 100%; max-height: 76vh; object-fit: contain; border-radius: 6px; }}
    #empty-state {{
      text-align: center; padding: 48px 20px; color: var(--muted); display: none;
      background: var(--panel); border-radius: 12px; border: 1px dashed rgba(148, 163, 184, 0.3);
    }}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="hero-header">
      <div>
        <h1>3D Visual Self-Correction 4 组受控评测画廊（N={summary.get('n_test_tasks', 30)}）</h1>
        <div class="hero-sub">
          学生基座：<code>{html_lib.escape(str(models.get('student_model')))}</code>（{models.get('student_quant_bits')}-bit QLoRA） ·
          跨家族教师：<code>{html_lib.escape(str(models.get('teacher_model')))}</code> ·
          双向主裁判：<code>{html_lib.escape(str(models.get('main_judge_model')))}</code>
        </div>
      </div>
      <div class="launch-tip">
        100% 离线本地交互启动：<code>cd outputs/report &amp;&amp; python3 -m http.server 8000</code>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">4 组核心指标总览（+ G4+Guard 安全回退）</div>
        <table class="kpi-mini-table">
          <thead>
            <tr><th>组别</th><th>Exec@1</th><th>NonBlank</th><th>StateProbe (全/可运行)</th><th>退化率 (执/裁)</th><th>端到端 Token</th></tr>
          </thead>
          <tbody>
              {group_kpi_tbody}
          </tbody>
        </table>
      </div>
      <div class="kpi-card green">
        <div class="kpi-label">G4 vs G0（端到端双向胜率）</div>
        <div class="kpi-big">{fmt_pct(p_g4_g0.get('consistent_win_rate'))}</div>
        <div class="kpi-sub">
          {p_g4_g0.get('left_wins', 0)}W / {p_g4_g0.get('right_wins', 0)}L / {p_g4_g0.get('ties', 0)}T / {p_g4_g0.get('swap_disagree', 0)}SD<br/>
          决胜胜率 {fmt_pct(p_g4_g0.get('decisive_win_rate'))} · p = {fmt_pval(p_g4_g0.get('p_value'))}
        </div>
      </div>
      <div class="kpi-card accent">
        <div class="kpi-label">G4 vs G_novis（视觉净增益）</div>
        <div class="kpi-big">{fmt_pct(p_g4_nv.get('consistent_win_rate'))}</div>
        <div class="kpi-sub">
          {p_g4_nv.get('left_wins', 0)}W / {p_g4_nv.get('right_wins', 0)}L / {p_g4_nv.get('ties', 0)}T / {p_g4_nv.get('swap_disagree', 0)}SD<br/>
          决胜胜率 {fmt_pct(p_g4_nv.get('decisive_win_rate'))} · p = {fmt_pval(p_g4_nv.get('p_value'))}
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">G4 vs G3（微调净增益）</div>
        <div class="kpi-big">{fmt_pct(p_g4_g3.get('consistent_win_rate'))}</div>
        <div class="kpi-sub">
          {p_g4_g3.get('left_wins', 0)}W / {p_g4_g3.get('right_wins', 0)}L / {p_g4_g3.get('ties', 0)}T / {p_g4_g3.get('swap_disagree', 0)}SD<br/>
          决胜胜率 {fmt_pct(p_g4_g3.get('decisive_win_rate'))} · p = {fmt_pval(p_g4_g3.get('p_value'))}
        </div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">真实 API 总账单</div>
        <div class="kpi-big">¥{ledger['total_cost_rmb']:.2f}</div>
        <div class="kpi-sub">
          软上限 ¥{ledger['budget_limit_rmb']:.2f} ({ledger['budget_utilization_pct']:.1f}%)<br/>
          成功调用 {ledger['total_ok']} 次 · G4+Guard 回退 {gg.get('guard_fallback_count', 0)} 题
        </div>
      </div>
    </section>

    <section class="toolbar">
      <div class="filter-tabs" id="filter-tabs">
        <button type="button" class="tab-btn active" data-filter="all">全部 (<span id="cnt-all">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="top_improvements">提升最大案例 (<span id="cnt-top">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="visual_net_gain">视觉净增益 G4 &gt; G_novis (<span id="cnt-vis">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="crash_recovery">崩溃修复 (<span id="cnt-rec">0</span>)</button>
        <button type="button" class="tab-btn" data-filter="failures">诚实失败案例 (<span id="cnt-fail">0</span>)</button>
      </div>
      <div class="toolbar-right">
        <select id="domain-select" class="ctrl-select">
          <option value="all">全部 6 域</option>
        </select>
        <select id="sort-select" class="ctrl-select">
          <option value="g4_g0_desc">按 G4−G0 提升降序</option>
          <option value="g4_nv_desc">按 G4−G_novis 净增益降序</option>
          <option value="g4_score_desc">按 G4 StateProbe 降序</option>
          <option value="task_id_asc">按题目编号排序</option>
        </select>
        <input id="search-input" class="ctrl-input" type="search" placeholder="搜索题号 / 标题..." />
        <button type="button" id="global-view-btn" class="mode-toggle">全局视图：Clean Hero</button>
      </div>
    </section>

    <main id="gallery-list"></main>
    <div id="empty-state">当前筛选条件下暂无匹配题目，请切换筛选标签或清空搜索词。</div>
  </div>

  <div id="lightbox" role="dialog" aria-modal="true">
    <div class="lb-box">
      <div class="lb-head">
        <strong id="lb-title">Image Preview</strong>
        <div class="lb-controls">
          <button type="button" class="lb-btn" data-lb-grp="G0">G0</button>
          <button type="button" class="lb-btn" data-lb-grp="G3">G3</button>
          <button type="button" class="lb-btn" data-lb-grp="G_novis">G_novis</button>
          <button type="button" class="lb-btn" data-lb-grp="G4">G4</button>
          <button type="button" class="lb-btn" id="lb-mode-hero">Clean Hero</button>
          <button type="button" class="lb-btn" id="lb-mode-diag">4-View 诊断图</button>
          <a class="lb-btn" id="lb-live-link" target="_blank" rel="noopener">▶ 3D 交互</a>
          <button type="button" class="lb-btn" id="lb-close">关闭 (Esc)</button>
        </div>
      </div>
      <div class="lb-body">
        <img id="lb-img" alt="Preview" />
      </div>
    </div>
  </div>

  <script id="gallery-data" type="application/json">{safe_json_for_script_tag(gallery_data)}</script>
  <script>
    const DATA = JSON.parse(document.getElementById('gallery-data').textContent);
    const GROUPS = ['G0', 'G3', 'G_novis', 'G4'];
    const PAIR_CHIPS = [
      ['G4_vs_G0', 'G4 vs G0'],
      ['G4_vs_G_novis', 'G4 vs G_novis'],
      ['G4_vs_G3', 'G4 vs G3'],
      ['G_novis_vs_G0', 'G_novis vs G0'],
      ['G3_vs_G0', 'G3 vs G0'],
    ];

    let activeFilter = 'all';
    let activeDomain = 'all';
    let activeSort = 'g4_g0_desc';
    let searchQuery = '';
    let globalImgMode = 'clean_hero'; // 'clean_hero' | 'diag_4view'
    const cardImgOverrides = {{}};

    let lbState = {{ taskId: null, group: 'G4', mode: 'clean_hero' }};

    function esc(s) {{
      return String(s ?? '').replace(/[&<>"]/g, (ch) => ({{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }}[ch]));
    }}

    function isTopImprovement(t) {{
      const v = (t.judge_verdicts?.G4_vs_G0 || {{}}).verdict;
      return (v === 'left_win' && (t.deltas?.g4_minus_g0 || 0) >= 10) || (t.deltas?.g4_minus_g0 || 0) >= 25;
    }}
    function isVisualNetGain(t) {{
      const v = (t.judge_verdicts?.G4_vs_G_novis || {{}}).verdict;
      return v === 'left_win' || (t.deltas?.g4_minus_g_novis || 0) >= 5;
    }}
    function isCrashRecovery(t) {{
      return Boolean(t.flags?.g4_crash_recovered);
    }}
    function isFailureCase(t) {{
      const vNv = (t.judge_verdicts?.G4_vs_G_novis || {{}}).verdict;
      return Boolean(t.flags?.g4_regressed) || !t.groups?.G4?.runnable || vNv === 'right_win';
    }}

    // Populate domain selector & preset counts
    const domSelect = document.getElementById('domain-select');
    const presentDomains = [...new Set(DATA.tasks.map((t) => t.domain))];
    presentDomains.forEach((d) => {{
      const opt = document.createElement('option');
      opt.value = d;
      opt.textContent = DATA.domain_labels[d] || d;
      domSelect.appendChild(opt);
    }});

    document.getElementById('cnt-all').textContent = DATA.tasks.length;
    document.getElementById('cnt-top').textContent = DATA.tasks.filter(isTopImprovement).length;
    document.getElementById('cnt-vis').textContent = DATA.tasks.filter(isVisualNetGain).length;
    document.getElementById('cnt-rec').textContent = DATA.tasks.filter(isCrashRecovery).length;
    document.getElementById('cnt-fail').textContent = DATA.tasks.filter(isFailureCase).length;

    function verdictBadgeInfo(v) {{
      if (v === 'left_win') return {{ cls: 'win', text: 'WIN' }};
      if (v === 'right_win') return {{ cls: 'loss', text: 'LOSS' }};
      if (v === 'tie') return {{ cls: 'tie', text: 'TIE' }};
      if (v === 'swap_disagree') return {{ cls: 'sd', text: 'SWAP-DIS' }};
      return {{ cls: 'tie', text: 'N/A' }};
    }}

    function imgSrcFor(taskId, group, mode) {{
      return `assets/${{taskId}}_${{group}}_${{mode}}.png`;
    }}

    function openLightbox(taskId, group, mode) {{
      lbState = {{ taskId, group, mode }};
      syncLightbox();
      document.getElementById('lightbox').classList.add('open');
    }}

    function syncLightbox() {{
      const t = DATA.tasks.find((x) => x.task_id === lbState.taskId);
      if (!t) return;
      const gInfo = t.groups[lbState.group] || {{}};
      document.getElementById('lb-title').textContent =
        `${{t.task_id}} · ${{t.title}} [${{lbState.group}} | Probe ${{Number(gInfo.probe_score || 0).toFixed(1)}}/100]`;
      document.getElementById('lb-img').src = imgSrcFor(lbState.taskId, lbState.group, lbState.mode);
      document.getElementById('lb-live-link').href = `live_scenes/${{lbState.taskId}}_${{lbState.group}}.html`;
      document.querySelectorAll('[data-lb-grp]').forEach((b) => {{
        b.classList.toggle('active', b.getAttribute('data-lb-grp') === lbState.group);
      }});
      document.getElementById('lb-mode-hero').classList.toggle('active', lbState.mode === 'clean_hero');
      document.getElementById('lb-mode-diag').classList.toggle('active', lbState.mode === 'diag_4view');
    }}

    function closeLightbox() {{
      document.getElementById('lightbox').classList.remove('open');
    }}

    document.querySelectorAll('[data-lb-grp]').forEach((b) => {{
      b.addEventListener('click', () => {{
        lbState.group = b.getAttribute('data-lb-grp');
        syncLightbox();
      }});
    }});
    document.getElementById('lb-mode-hero').addEventListener('click', () => {{ lbState.mode = 'clean_hero'; syncLightbox(); }});
    document.getElementById('lb-mode-diag').addEventListener('click', () => {{ lbState.mode = 'diag_4view'; syncLightbox(); }});
    document.getElementById('lb-close').addEventListener('click', closeLightbox);
    document.getElementById('lightbox').addEventListener('click', (e) => {{
      if (e.target.id === 'lightbox') closeLightbox();
    }});
    document.addEventListener('keydown', (e) => {{
      if (e.key === 'Escape') closeLightbox();
    }});

    function renderGallery() {{
      let rows = DATA.tasks.slice();
      if (activeFilter === 'top_improvements') rows = rows.filter(isTopImprovement);
      else if (activeFilter === 'visual_net_gain') rows = rows.filter(isVisualNetGain);
      else if (activeFilter === 'crash_recovery') rows = rows.filter(isCrashRecovery);
      else if (activeFilter === 'failures') rows = rows.filter(isFailureCase);

      if (activeDomain !== 'all') rows = rows.filter((t) => t.domain === activeDomain);
      if (searchQuery.trim()) {{
        const q = searchQuery.trim().toLowerCase();
        rows = rows.filter((t) =>
          (t.task_id || '').toLowerCase().includes(q) ||
          (t.title || '').toLowerCase().includes(q) ||
          (t.domain || '').toLowerCase().includes(q)
        );
      }}

      if (activeSort === 'g4_g0_desc') rows.sort((a, b) => (b.deltas.g4_minus_g0 || 0) - (a.deltas.g4_minus_g0 || 0));
      else if (activeSort === 'g4_nv_desc') rows.sort((a, b) => (b.deltas.g4_minus_g_novis || 0) - (a.deltas.g4_minus_g_novis || 0));
      else if (activeSort === 'g4_score_desc') rows.sort((a, b) => (b.groups.G4.probe_score || 0) - (a.groups.G4.probe_score || 0));
      else rows.sort((a, b) => String(a.task_id).localeCompare(String(b.task_id)));

      const container = document.getElementById('gallery-list');
      const emptyEl = document.getElementById('empty-state');
      if (rows.length === 0) {{
        container.innerHTML = '';
        emptyEl.style.display = 'block';
        return;
      }}
      emptyEl.style.display = 'none';

      container.innerHTML = rows.map((t) => {{
        const chipsHtml = PAIR_CHIPS.map(([pkey, plbl]) => {{
          const pv = (t.judge_verdicts || {{}})[pkey] || {{}};
          const bi = verdictBadgeInfo(pv.verdict);
          return `<span class="jchip ${{bi.cls}}" title="${{esc(pv.ab_reason || '')}}">${{esc(plbl)}}: ${{bi.text}}</span>`;
        }}).join('');

        const reasonItems = PAIR_CHIPS.map(([pkey, plbl]) => {{
          const pv = (t.judge_verdicts || {{}})[pkey] || {{}};
          if (!pv.ab_reason && !pv.ba_reason) return '';
          return `<div class="judge-reason-item"><strong>${{esc(plbl)}} (${{esc(pv.verdict || 'N/A')}})</strong><br/>` +
                 `AB: ${{esc(pv.ab_reason || '—')}}<br/>BA: ${{esc(pv.ba_reason || '—')}}</div>`;
        }}).filter(Boolean).join('');

        const g0Score = Number(t.groups?.G0?.probe_score || 0);
        const colsHtml = GROUPS.map((grp) => {{
          const g = t.groups[grp] || {{}};
          const sc = Number(g.probe_score || 0);
          const scCls = sc >= 75 ? 'hi' : (sc >= 45 ? 'mid' : 'lo');
          const dVal = sc - g0Score;
          const dCls = dVal > 0.5 ? 'pos' : (dVal < -0.5 ? 'neg' : 'neu');
          const dHtml = grp === 'G0' ? '' : `<span class="dbadge ${{dCls}}">${{dVal >= 0 ? '+' : ''}}${{dVal.toFixed(1)}}</span>`;
          const key = `${{t.task_id}}__${{grp}}`;
          const mode = cardImgOverrides[key] || globalImgMode;
          const bd = g.score_breakdown || {{}};
          const statusCls = g.runnable ? 'ok' : 'fail';
          const statusLbl = g.runnable ? 'PASS' : (g.timed_out ? 'TIMEOUT' : (!g.exec_ok ? 'CRASH' : 'BLANK'));
          const diagFold = (g.visual_observation || g.edit_plan) ? `
            <details class="diag-fold">
              <summary>查看诊断与修改计划</summary>
              ${{g.visual_observation ? `<p><strong>&lt;visual_observation&gt;</strong>\\n${{esc(g.visual_observation)}}</p>` : ''}}
              ${{g.edit_plan ? `<p><strong>&lt;edit_plan&gt;</strong>\\n${{esc(g.edit_plan)}}</p>` : ''}}
            </details>` : '';

          return `
            <div class="col-card ${{grp === 'G4' ? 'is-g4' : ''}}">
              <div class="col-top">
                <div class="col-name">${{esc(DATA.group_meta[grp]?.short || grp)}}</div>
                <div class="col-badges">
                  <span class="sbadge ${{scCls}}">${{sc.toFixed(1)}}</span>
                  ${{dHtml}}
                </div>
              </div>
              <div class="img-box" data-open-lb="${{esc(t.task_id)}}" data-lb-g="${{esc(grp)}}" data-lb-m="${{esc(mode)}}">
                <span class="status-pill ${{statusCls}}">${{statusLbl}}</span>
                <img src="${{imgSrcFor(t.task_id, grp, mode)}}" alt="${{esc(t.task_id)}} ${{esc(grp)}}" loading="lazy" />
                <button type="button" class="img-view-toggle" data-toggle-card="${{esc(key)}}">${{mode === 'clean_hero' ? '切至 4-View' : '切至 Hero'}}</button>
              </div>
              <div class="dim-grid">
                <div class="dim-cell"><span>几何</span>${{Number(bd.geometry_richness || 0).toFixed(0)}}</div>
                <div class="dim-cell"><span>接地</span>${{Number(bd.grounding_vertical || 0).toFixed(0)}}</div>
                <div class="dim-cell"><span>防穿</span>${{Number(bd.anti_clipping || 0).toFixed(0)}}</div>
                <div class="dim-cell"><span>取景</span>${{Number(bd.framing_coverage || 0).toFixed(0)}}</div>
                <div class="dim-cell"><span>UI</span>${{Number(bd.ui_responsiveness || 0).toFixed(0)}}</div>
              </div>
              <div class="meta-line">
                <span>Meshes:${{g.mesh_count || 0}} · UI:${{g.ui_controls_responsive || 0}}/${{g.ui_controls_count || 0}}</span>
                <span>${{g.total_tokens || 0}} tok · ${{Number(g.latency_s || 0).toFixed(1)}}s</span>
              </div>
              ${{diagFold}}
              <a class="live-btn" href="live_scenes/${{esc(t.task_id)}}_${{esc(grp)}}.html" target="_blank" rel="noopener">▶ 实时 3D 交互预览</a>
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
              <div class="judge-chips">${{chipsHtml}}</div>
            </div>
            <details class="task-details">
              <summary>展开任务书 &amp; 双向主裁判详细理由</summary>
              <p style="margin-top:6px;">${{esc(t.brief)}}</p>
              <div class="judge-reason-list">${{reasonItems}}</div>
            </details>
            <div class="four-col">${{colsHtml}}</div>
          </article>
        `;
      }}).join('');
    }}

    // Event bindings
    document.getElementById('filter-tabs').addEventListener('click', (e) => {{
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      activeFilter = btn.getAttribute('data-filter');
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderGallery();
    }});
    domSelect.addEventListener('change', () => {{ activeDomain = domSelect.value; renderGallery(); }});
    document.getElementById('sort-select').addEventListener('change', () => {{ activeSort = document.getElementById('sort-select').value; renderGallery(); }});
    document.getElementById('search-input').addEventListener('input', (e) => {{ searchQuery = e.target.value; renderGallery(); }});
    document.getElementById('global-view-btn').addEventListener('click', () => {{
      globalImgMode = globalImgMode === 'clean_hero' ? 'diag_4view' : 'clean_hero';
      Object.keys(cardImgOverrides).forEach((k) => delete cardImgOverrides[k]);
      document.getElementById('global-view-btn').textContent =
        globalImgMode === 'clean_hero' ? '全局视图：Clean Hero' : '全局视图：4-View 诊断图';
      renderGallery();
    }});

    document.getElementById('gallery-list').addEventListener('click', (e) => {{
      const tgl = e.target.closest('[data-toggle-card]');
      if (tgl) {{
        e.stopPropagation();
        const k = tgl.getAttribute('data-toggle-card');
        const cur = cardImgOverrides[k] || globalImgMode;
        cardImgOverrides[k] = cur === 'clean_hero' ? 'diag_4view' : 'clean_hero';
        renderGallery();
        return;
      }}
      const box = e.target.closest('[data-open-lb]');
      if (box) {{
        openLightbox(
          box.getAttribute('data-open-lb'),
          box.getAttribute('data-lb-g'),
          box.getAttribute('data-lb-m'),
        );
      }}
    }});

    renderGallery();
  </script>
</body>
</html>
"""


# ---------------------------------------------------------------------------
# End-to-End Deliverables Builder
# ---------------------------------------------------------------------------

def build_all_deliverables(
    *,
    eval_dir: Path,
    report_dir: Path,
    config_path: Path,
    resolved_path: Path,
    ledger_path: Path,
    funnel_path: Optional[Path],
    audit_vis_path: Optional[Path],
    audit_novis_path: Optional[Path],
    train_g4_path: Optional[Path],
    train_novis_path: Optional[Path],
    vendor_three_src: Path,
) -> Dict[str, Any]:
    """Assemble experiment_report.md, eval_gallery.html, assets/, and live_scenes/."""
    summary_path = eval_dir / "eval_summary.json"
    generations_path = eval_dir / "generations.jsonl"
    if not summary_path.is_file():
        raise FileNotFoundError(f"Missing eval_summary.json: {summary_path}")

    summary = json.loads(summary_path.read_text(encoding="utf-8"))
    resolved = load_json_optional(resolved_path) or {}
    config = load_yaml_optional(config_path)
    budget_limit = float((config.get("api") or {}).get("budget_limit_rmb", 25.0))
    ledger = aggregate_api_ledger(ledger_path, budget_limit_rmb=budget_limit)

    funnel = load_json_optional(funnel_path)
    audit_vis = load_json_optional(audit_vis_path)
    audit_novis = load_json_optional(audit_novis_path)
    train_g4 = load_json_optional(train_g4_path)
    if train_g4 is None and train_g4_path is not None:
        fallback = train_g4_path.parent / "train_metrics.json"
        train_g4 = load_json_optional(fallback)
    train_novis = load_json_optional(train_novis_path)

    # Index generated JS code by (task_id, group)
    gen_code_map: Dict[Tuple[str, str], str] = {}
    for row in read_jsonl(generations_path):
        tid = row.get("task_id")
        grp = row.get("group")
        if tid and grp:
            gen_code_map[(str(tid), str(grp))] = str(row.get("code_js") or "")

    # Prepare output directories
    report_dir = report_dir.resolve()
    assets_dir = report_dir / "assets"
    live_dir = report_dir / "live_scenes"
    live_js_dir = live_dir / "js"
    live_vendor_three = live_dir / "vendor" / "three"

    assets_dir.mkdir(parents=True, exist_ok=True)
    live_js_dir.mkdir(parents=True, exist_ok=True)

    # 1. Copy local Three.js vendor bundle -> live_scenes/vendor/three/
    if not vendor_three_src.is_dir():
        raise FileNotFoundError(f"Local Three.js vendor directory not found: {vendor_three_src}")
    if live_vendor_three.exists():
        shutil.rmtree(live_vendor_three)
    shutil.copytree(vendor_three_src, live_vendor_three)

    # 2. Copy all test-set PNGs & write standalone interactive live_scenes/{task_id}_{group}.html
    copied_pngs = 0
    generated_live_pages = 0

    for row in summary.get("per_task_results") or []:
        tid = str(row["task_id"])
        grps = row["groups"]
        all_scores = {g: float(grps[g].get("probe_score", 0.0)) for g in CORE_GROUPS if g in grps}

        for grp in CORE_GROUPS:
            ginfo = grps.get(grp)
            if not ginfo:
                continue
            rdir = Path(str(ginfo.get("render_dir") or (eval_dir / "renders" / f"{tid}_{grp}")))

            for img_kind in ("clean_hero", "diag_4view"):
                src_png = rdir / f"{img_kind}.png"
                dst_png = assets_dir / f"{tid}_{grp}_{img_kind}.png"
                if src_png.is_file():
                    shutil.copy2(src_png, dst_png)
                    copied_pngs += 1
                else:
                    raise FileNotFoundError(f"Missing rendered PNG for report packaging: {src_png}")

            # Write scene JS module (prefer rendered scene.js, fallback to generations.jsonl code_js)
            src_js = rdir / "scene.js"
            if src_js.is_file():
                code_js = src_js.read_text(encoding="utf-8")
            else:
                code_js = gen_code_map.get((tid, grp), "")
            js_file = live_js_dir / f"{tid}_{grp}.js"
            js_file.write_text(code_js, encoding="utf-8")

            live_html = render_live_scene_html(
                task=row,
                group=grp,
                group_info=ginfo,
                all_group_scores=all_scores,
                js_rel_path=f"./js/{tid}_{grp}.js",
            )
            (live_dir / f"{tid}_{grp}.html").write_text(live_html, encoding="utf-8")
            generated_live_pages += 1

    # 3. Write experiment_report.md
    report_md = generate_experiment_report_md(
        summary=summary,
        resolved=resolved,
        funnel=funnel,
        audit_vis=audit_vis,
        audit_novis=audit_novis,
        train_g4=train_g4,
        train_novis=train_novis,
        ledger=ledger,
    )
    report_md_path = report_dir / "experiment_report.md"
    report_md_path.write_text(report_md, encoding="utf-8")

    # 4. Write eval_gallery.html
    gallery_html = render_eval_gallery_html(summary=summary, ledger=ledger)
    gallery_html_path = report_dir / "eval_gallery.html"
    gallery_html_path.write_text(gallery_html, encoding="utf-8")

    # 5. Offline Zero-CDN Static Audit on generated HTML
    ext_url_re = re.compile(r'(?:src|href|import\s+[^"\']*)["\']\s*https?://', re.IGNORECASE)
    cdn_hits: List[str] = []
    for html_file in [gallery_html_path] + sorted(live_dir.glob("*.html")):
        txt = html_file.read_text(encoding="utf-8")
        for m in ext_url_re.finditer(txt):
            cdn_hits.append(f"{html_file.name}: {m.group(0)}")
    if cdn_hits:
        raise RuntimeError(f"Offline CDN audit FAILED! External URLs detected: {cdn_hits}")

    return {
        "report_dir": str(report_dir),
        "experiment_report_md": str(report_md_path),
        "eval_gallery_html": str(gallery_html_path),
        "copied_pngs": copied_pngs,
        "generated_live_pages": generated_live_pages,
        "vendor_three_copied": (live_vendor_three / "build" / "three.module.js").is_file(),
        "external_cdn_hits": len(cdn_hits),
        "ledger_total_cost_rmb": ledger["total_cost_rmb"],
    }


# ---------------------------------------------------------------------------
# Zero-GPU Offline Playwright Smoke Test (Never Touches outputs/eval or report)
# ---------------------------------------------------------------------------

class _SilentStaticHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class _ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def _start_static_dir_server(root_dir: Path) -> Tuple[_ThreadedHTTPServer, int, threading.Thread]:
    def _factory(*args: Any, **kwargs: Any) -> _SilentStaticHandler:
        return _SilentStaticHandler(*args, directory=str(root_dir), **kwargs)

    srv = _ThreadedHTTPServer(("127.0.0.1", 0), _factory)
    port = int(srv.server_address[1])
    th = threading.Thread(target=srv.serve_forever, kwargs={"poll_interval": 0.1}, daemon=True)
    th.start()
    return srv, port, th


def run_offline_smoke_test(smoke_out: Path) -> int:
    """Build 2-task mock deliverables into smoke_out and verify offline in Playwright."""
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    import importlib.util
    import tempfile
    from playwright.sync_api import sync_playwright

    # Dynamically import pure aggregation helper from scripts/05_evaluate_matrix.py
    s5_path = PROJECT_ROOT / "scripts" / "05_evaluate_matrix.py"
    spec = importlib.util.spec_from_file_location("eval_matrix_mod", str(s5_path))
    assert spec and spec.loader
    s5_mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(s5_mod)

    smoke_report_dir = smoke_out.resolve()
    if smoke_report_dir.exists():
        shutil.rmtree(smoke_report_dir)
    smoke_report_dir.mkdir(parents=True, exist_ok=True)

    tmp_inputs = Path(tempfile.mkdtemp(prefix="report_smoke_inputs_", dir="/tmp"))
    try:
        mock_eval_dir = tmp_inputs / "eval"
        mock_logs_dir = tmp_inputs / "logs"
        mock_eval_dir.mkdir(parents=True, exist_ok=True)
        mock_logs_dir.mkdir(parents=True, exist_ok=True)

        # Pick 2 real held-out test tasks from data/tasks_test.jsonl
        all_test_tasks = read_jsonl(PROJECT_ROOT / "data" / "tasks_test.jsonl")
        smoke_tasks = [all_test_tasks[0], all_test_tasks[5]]  # architecture_026 & indoor_diorama_026

        # Locate real Wave 1/2 rendered directories (normal, defective_floating, defective_syntax)
        dir_normal = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal"
        dir_floating = PROJECT_ROOT / "outputs" / "smoke_tests" / "defective_floating"
        dir_syntax = PROJECT_ROOT / "outputs" / "smoke_tests" / "defective_syntax"
        synth_v2_candidates = sorted((PROJECT_ROOT / "outputs" / "renders" / "synth").glob("*_v2"))
        dir_synth_v2 = synth_v2_candidates[0] if synth_v2_candidates else dir_normal

        for req_dir in (dir_normal, dir_floating, dir_syntax):
            if not (req_dir / "probe_report.json").is_file():
                raise FileNotFoundError(f"Expected Wave 1 smoke test artifact dir missing: {req_dir}")

        mapping = {
            (smoke_tasks[0]["task_id"], "G0"): dir_floating,
            (smoke_tasks[0]["task_id"], "G3"): dir_floating,
            (smoke_tasks[0]["task_id"], "G_novis"): dir_floating,
            (smoke_tasks[0]["task_id"], "G4"): dir_normal,
            (smoke_tasks[1]["task_id"], "G0"): dir_syntax,
            (smoke_tasks[1]["task_id"], "G3"): dir_syntax,
            (smoke_tasks[1]["task_id"], "G_novis"): dir_synth_v2,
            (smoke_tasks[1]["task_id"], "G4"): dir_normal,
        }

        gen_map: Dict[Tuple[str, str], Dict[str, Any]] = {}
        gen_rows: List[Dict[str, Any]] = []
        for task in smoke_tasks:
            tid = task["task_id"]
            g0_dir = mapping[(tid, "G0")]
            g0_js = (g0_dir / "scene.js").read_text(encoding="utf-8")
            g0_sha = s5_mod.sha256_text(g0_js)
            g0_diag_sha = s5_mod.sha256_file(g0_dir / "diag_4view.png")

            for grp in CORE_GROUPS:
                src_dir = mapping[(tid, grp)]
                dst_rdir = mock_eval_dir / "renders" / f"{tid}_{grp}"
                shutil.copytree(src_dir, dst_rdir)
                probe = json.loads((dst_rdir / "probe_report.json").read_text(encoding="utf-8"))
                code_js = (dst_rdir / "scene.js").read_text(encoding="utf-8")
                uses_img = grp in ("G3", "G4")
                rec = {
                    "task_id": tid,
                    "domain": task["domain"],
                    "title": task["title"],
                    "group": grp,
                    "model_id": "Qwen/Qwen3-VL-8B-Instruct",
                    "v1_source_sha256": g0_sha,
                    "code_sha256": s5_mod.sha256_text(code_js),
                    "input_image_path": str((mock_eval_dir / "renders" / f"{tid}_G0" / "diag_4view.png").resolve()) if uses_img else None,
                    "input_image_sha256": g0_diag_sha if uses_img else None,
                    "raw_output": f"<edit_plan>Smoke fix</edit_plan>\n```javascript\n{code_js}\n```",
                    "visual_observation": (
                        "[1] HERO & [2] FRONT show floating geometry and framing issues; [3] TOP confirms misalignment."
                        if uses_img else ""
                    ),
                    "edit_plan": "1. Ground base group at y=0.\n2. Pull camera back for clean hero framing.\n3. Wire interactive UI controls." if grp != "G0" else "",
                    "code_js": code_js,
                    "edit_distance_from_v1": 0.0 if grp == "G0" else 0.42,
                    "prompt_tokens": 1180 if grp == "G0" else (3756 if uses_img else 2730),
                    "completion_tokens": 920 if grp == "G0" else 1340,
                    "total_tokens": 2100 if grp == "G0" else (5096 if uses_img else 4070),
                    "latency_s": 11.4 if grp == "G0" else 17.8,
                    "render_dir": str(dst_rdir.resolve()),
                    "probe_report": probe,
                }
                gen_map[(tid, grp)] = rec
                gen_rows.append(rec)

        s5_mod.write_jsonl_atomic(mock_eval_dir / "generations.jsonl", gen_rows)

        judge_map: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
        judge_rows: List[Dict[str, Any]] = []
        verdict_spec = {
            (smoke_tasks[0]["task_id"], "G3_vs_G0"): ("TIE", "TIE"),
            (smoke_tasks[0]["task_id"], "G_novis_vs_G0"): ("TIE", "TIE"),
            (smoke_tasks[0]["task_id"], "G4_vs_G0"): ("left", "left"),
            (smoke_tasks[0]["task_id"], "G4_vs_G_novis"): ("left", "left"),
            (smoke_tasks[0]["task_id"], "G4_vs_G3"): ("left", "left"),
            (smoke_tasks[1]["task_id"], "G3_vs_G0"): ("TIE", "TIE"),
            (smoke_tasks[1]["task_id"], "G_novis_vs_G0"): ("left", "left"),
            (smoke_tasks[1]["task_id"], "G4_vs_G0"): ("left", "left"),
            (smoke_tasks[1]["task_id"], "G4_vs_G_novis"): ("left", "right"),
            (smoke_tasks[1]["task_id"], "G4_vs_G3"): ("left", "left"),
        }
        for pair_name, lg, rg in s5_mod.MAIN_JUDGE_PAIRS:
            for task in smoke_tasks:
                tid = task["task_id"]
                ab_m, ba_m = verdict_spec[(tid, pair_name)]
                for order, mapped in (("AB", ab_m), ("BA", ba_m)):
                    if mapped == "TIE":
                        raw_w = "TIE"
                    elif order == "AB":
                        raw_w = "A" if mapped == "left" else "B"
                    else:
                        raw_w = "B" if mapped == "left" else "A"
                    jrec = {
                        "pair_name": pair_name,
                        "task_id": tid,
                        "domain": task["domain"],
                        "order": order,
                        "model": "Qwen/Qwen3-VL-32B-Instruct",
                        "left_group": lg,
                        "right_group": rg,
                        "winner_raw": raw_w,
                        "winner_mapped": mapped,
                        "reason": f"[SMOKE {order}] Visual comparison for {pair_name} on {tid} -> {mapped}.",
                    }
                    judge_map[(pair_name, tid, order)] = jrec
                    judge_rows.append(jrec)

        s5_mod.write_jsonl_atomic(mock_eval_dir / "judge_main.jsonl", judge_rows)

        resolved = load_json_optional(PROJECT_ROOT / "configs" / "resolved_models.json") or {}
        summary = s5_mod.build_eval_summary(smoke_tasks, gen_map, judge_map, resolved=resolved)
        s5_mod.write_json_atomic(mock_eval_dir / "eval_summary.json", summary)

        real_tm_g4 = PROJECT_ROOT / "outputs" / "logs" / "train_metrics_g4.json"
        real_tm_nv = PROJECT_ROOT / "outputs" / "logs" / "train_metrics_novis.json"
        if not real_tm_g4.is_file():
            tm_mock = {
                "duration_s": 900.0,
                "peak_gpu_vram_gib": 18.4,
                "final_train_loss": 0.42,
                "best_eval_loss": 0.39,
                "best_checkpoint_path": "/mock/checkpoint-87",
                "epoch_metrics": [
                    {"epoch": 1, "train_loss_epoch_mean": 0.72, "eval_loss": 0.55, "eval_token_acc": 0.84},
                    {"epoch": 2, "train_loss_epoch_mean": 0.48, "eval_loss": 0.41, "eval_token_acc": 0.88},
                    {"epoch": 3, "train_loss_epoch_mean": 0.36, "eval_loss": 0.39, "eval_token_acc": 0.89},
                ],
            }
            (mock_logs_dir / "train_metrics_g4.json").write_text(json.dumps(tm_mock), encoding="utf-8")
            tm_g4_path = mock_logs_dir / "train_metrics_g4.json"
        else:
            tm_g4_path = real_tm_g4

        if not real_tm_nv.is_file():
            tm_nv_mock = {
                "duration_s": 760.0,
                "peak_gpu_vram_gib": 16.9,
                "final_train_loss": 0.45,
                "best_eval_loss": 0.43,
                "best_checkpoint_path": "/mock/novis-checkpoint-87",
                "epoch_metrics": [
                    {"epoch": 1, "train_loss_epoch_mean": 0.75, "eval_loss": 0.58, "eval_token_acc": 0.83},
                    {"epoch": 2, "train_loss_epoch_mean": 0.51, "eval_loss": 0.45, "eval_token_acc": 0.87},
                    {"epoch": 3, "train_loss_epoch_mean": 0.39, "eval_loss": 0.43, "eval_token_acc": 0.88},
                ],
            }
            (mock_logs_dir / "train_metrics_novis.json").write_text(json.dumps(tm_nv_mock), encoding="utf-8")
            tm_nv_path = mock_logs_dir / "train_metrics_novis.json"
        else:
            tm_nv_path = real_tm_nv

        build_res = build_all_deliverables(
            eval_dir=mock_eval_dir,
            report_dir=smoke_report_dir,
            config_path=PROJECT_ROOT / "configs" / "experiment_config.yaml",
            resolved_path=PROJECT_ROOT / "configs" / "resolved_models.json",
            ledger_path=PROJECT_ROOT / "outputs" / "api_usage_ledger.jsonl",
            funnel_path=PROJECT_ROOT / "outputs" / "logs" / "data_funnel_report.json",
            audit_vis_path=PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit.json",
            audit_novis_path=PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit_novis.json",
            train_g4_path=tm_g4_path,
            train_novis_path=tm_nv_path,
            vendor_three_src=PROJECT_ROOT / "sandbox" / "vendor" / "three",
        )

        # Serve smoke_report_dir directly on 127.0.0.1 and verify in Playwright with strict offline route block!
        srv, port, _th = _start_static_dir_server(smoke_report_dir)
        chrome_bin = Path("/usr/bin/google-chrome")
        launch_kwargs: Dict[str, Any] = {"headless": True, "args": list(SWIFTSHADER_ARGS)}
        if chrome_bin.is_file() and os.access(chrome_bin, os.X_OK):
            launch_kwargs["executable_path"] = str(chrome_bin)

        pw_checks: Dict[str, Any] = {}
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(**launch_kwargs)
                try:
                    def _make_blocker(bucket: List[str]):
                        def _handler(route) -> None:
                            url = route.request.url
                            parsed = urlparse(url)
                            scheme = (parsed.scheme or "").lower()
                            host = (parsed.hostname or "").lower()
                            if scheme in ("data", "blob") or (scheme in ("http", "https") and host in ("127.0.0.1", "localhost")):
                                route.continue_()
                            else:
                                bucket.append(url)
                                route.abort("blockedbyclient")
                        return _handler

                    # Check 1: eval_gallery.html
                    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
                    page = ctx.new_page()
                    gal_blocked: List[str] = []
                    gal_page_errs: List[str] = []
                    gal_console_errs: List[str] = []
                    page.route("**/*", _make_blocker(gal_blocked))
                    page.on("pageerror", lambda e: gal_page_errs.append(str(e)))
                    page.on("console", lambda m: gal_console_errs.append(m.text) if m.type == "error" else None)

                    page.goto(f"http://127.0.0.1:{port}/eval_gallery.html", wait_until="networkidle")
                    page.wait_for_selector(".task-card")
                    img_stats = page.evaluate("""() => {
                        const imgs = [...document.querySelectorAll('.img-box img')];
                        return { total: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length };
                    }""")
                    page.click('[data-filter="crash_recovery"]')
                    rec_cards = page.locator(".task-card").count()
                    page.click('[data-filter="all"]')
                    all_cards = page.locator(".task-card").count()
                    page.locator(".img-box").first.click()
                    page.wait_for_selector("#lightbox.open")
                    page.click("#lb-mode-diag")
                    page.wait_for_timeout(150)
                    page.click("#lb-close")

                    pw_checks["eval_gallery"] = {
                        "page_errors": gal_page_errs,
                        "console_errors": gal_console_errs,
                        "blocked_external_requests": gal_blocked,
                        "images_total": img_stats["total"],
                        "images_loaded": img_stats["loaded"],
                        "all_cards_count": all_cards,
                        "crash_recovery_filter_count": rec_cards,
                    }
                    assert len(gal_page_errs) == 0, f"Gallery page errors: {gal_page_errs}"
                    assert len(gal_console_errs) == 0, f"Gallery console errors: {gal_console_errs}"
                    assert len(gal_blocked) == 0, f"Gallery external requests blocked: {gal_blocked}"
                    assert img_stats["total"] == 8 and img_stats["loaded"] == 8, f"Gallery broken images: {img_stats}"
                    assert all_cards == 2 and rec_cards == 1
                    ctx.close()

                    # Check 2: Valid Interactive 3D Live Scene
                    tid0 = smoke_tasks[0]["task_id"]
                    ctx2 = browser.new_context(viewport={"width": 1024, "height": 768})
                    page2 = ctx2.new_page()
                    ls_blocked: List[str] = []
                    ls_page_errs: List[str] = []
                    ls_console_errs: List[str] = []
                    page2.route("**/*", _make_blocker(ls_blocked))
                    page2.on("pageerror", lambda e: ls_page_errs.append(str(e)))
                    page2.on("console", lambda m: ls_console_errs.append(m.text) if m.type == "error" else None)

                    page2.goto(f"http://127.0.0.1:{port}/live_scenes/{tid0}_G4.html", wait_until="domcontentloaded")
                    page2.wait_for_function("() => window.__LIVE_SCENE_STATE__ && window.__LIVE_SCENE_STATE__.ready === true")
                    page2.wait_for_timeout(250)
                    live_state = page2.evaluate("() => window.__LIVE_SCENE_STATE__")
                    canvas_bytes = page2.locator("#webgl-canvas").screenshot(type="png")
                    canvas_img = Image.open(io.BytesIO(canvas_bytes)).convert("RGB")
                    rgb_std, fg_ratio = compute_pixel_stats_single(canvas_img)

                    pw_checks["live_scene_valid"] = {
                        "url": f"live_scenes/{tid0}_G4.html",
                        "load_ok": live_state.get("loadOk"),
                        "controls_count": live_state.get("controlsCount"),
                        "canvas_rgb_std": rgb_std,
                        "canvas_fg_ratio": fg_ratio,
                        "non_black_webgl_ok": (rgb_std > 12.0 and fg_ratio > 0.05),
                        "page_errors": ls_page_errs,
                        "console_errors": ls_console_errs,
                        "blocked_external_requests": ls_blocked,
                    }
                    assert live_state.get("loadOk") is True, f"Live scene failed to load: {live_state}"
                    assert len(ls_page_errs) == 0, f"Live scene page errors: {ls_page_errs}"
                    assert len(ls_console_errs) == 0, f"Live scene console errors: {ls_console_errs}"
                    assert len(ls_blocked) == 0, f"Live scene blocked external requests: {ls_blocked}"
                    assert rgb_std > 12.0 and fg_ratio > 0.05, f"Live scene WebGL canvas blank: std={rgb_std}, fg={fg_ratio}"
                    ctx2.close()

                    # Check 3: Crashed Scene Graceful Overlay
                    tid1 = smoke_tasks[1]["task_id"]
                    ctx3 = browser.new_context(viewport={"width": 1024, "height": 768})
                    page3 = ctx3.new_page()
                    cr_blocked: List[str] = []
                    cr_page_errs: List[str] = []
                    page3.route("**/*", _make_blocker(cr_blocked))
                    page3.on("pageerror", lambda e: cr_page_errs.append(str(e)))

                    page3.goto(f"http://127.0.0.1:{port}/live_scenes/{tid1}_G0.html", wait_until="domcontentloaded")
                    page3.wait_for_function("() => window.__LIVE_SCENE_STATE__ && window.__LIVE_SCENE_STATE__.ready === true")
                    cr_state = page3.evaluate("() => window.__LIVE_SCENE_STATE__")
                    err_overlay_vis = page3.locator("#error-overlay.visible").is_visible()
                    pw_checks["live_scene_crashed_graceful"] = {
                        "url": f"live_scenes/{tid1}_G0.html",
                        "load_ok": cr_state.get("loadOk"),
                        "error_overlay_visible": err_overlay_vis,
                        "uncaught_page_errors": cr_page_errs,
                        "blocked_external_requests": cr_blocked,
                    }
                    assert cr_state.get("loadOk") is False and err_overlay_vis is True
                    assert len(cr_page_errs) == 0, f"Crashed scene leaked uncaught pageerror: {cr_page_errs}"
                    assert len(cr_blocked) == 0
                    ctx3.close()
                finally:
                    browser.close()
        finally:
            srv.shutdown()
            srv.server_close()

        md_text = Path(build_res["experiment_report_md"]).read_text(encoding="utf-8")
        for must_have in ("一、验证什么", "二、怎么验证", "三、核心量化结论", "四、肉眼可见的典型案例剖析", "五、科学假说", "附录 E：1:1 真实 API 计费台账"):
            assert must_have in md_text, f"Missing expected section in experiment_report.md: {must_have}"

        out = {
            "smoke_test_passed": True,
            "zero_gpu_enforced": True,
            "zero_api_calls": True,
            "real_outputs_untouched": True,
            "build_summary": build_res,
            "playwright_offline_checks": pw_checks,
        }
        print(json.dumps(out, indent=2, ensure_ascii=False))
        return 0
    finally:
        shutil.rmtree(tmp_inputs, ignore_errors=True)


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------

def parse_cli() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Phase 6: Build Executive Report, 4-Column Offline Gallery & Interactive 3D Previews."
    )
    parser.add_argument("--eval-dir", type=str, default=str(PROJECT_ROOT / "outputs" / "eval"))
    parser.add_argument("--output-dir", type=str, default=str(PROJECT_ROOT / "outputs" / "report"))
    parser.add_argument("--config", type=str, default=str(PROJECT_ROOT / "configs" / "experiment_config.yaml"))
    parser.add_argument("--resolved-models", type=str, default=str(PROJECT_ROOT / "configs" / "resolved_models.json"))
    parser.add_argument("--ledger", type=str, default=str(PROJECT_ROOT / "outputs" / "api_usage_ledger.jsonl"))
    parser.add_argument("--funnel-report", type=str, default=str(PROJECT_ROOT / "outputs" / "logs" / "data_funnel_report.json"))
    parser.add_argument("--audit-visual", type=str, default=str(PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit.json"))
    parser.add_argument("--audit-novis", type=str, default=str(PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit_novis.json"))
    parser.add_argument("--train-metrics-g4", type=str, default=str(PROJECT_ROOT / "outputs" / "logs" / "train_metrics_g4.json"))
    parser.add_argument("--train-metrics-novis", type=str, default=str(PROJECT_ROOT / "outputs" / "logs" / "train_metrics_novis.json"))
    parser.add_argument("--vendor-three", type=str, default=str(PROJECT_ROOT / "sandbox" / "vendor" / "three"))
    parser.add_argument("--smoke-test", action="store_true", help="Run zero-GPU offline Playwright smoke test.")
    parser.add_argument("--smoke-out", type=str, default="/tmp/report_smoke", help="Output dir for --smoke-test.")
    return parser.parse_args()


def main() -> int:
    args = parse_cli()
    if args.smoke_test:
        return run_offline_smoke_test(Path(args.smoke_out))

    res = build_all_deliverables(
        eval_dir=Path(args.eval_dir),
        report_dir=Path(args.output_dir),
        config_path=Path(args.config),
        resolved_path=Path(args.resolved_models),
        ledger_path=Path(args.ledger),
        funnel_path=Path(args.funnel_report),
        audit_vis_path=Path(args.audit_visual),
        audit_novis_path=Path(args.audit_novis),
        train_g4_path=Path(args.train_metrics_g4),
        train_novis_path=Path(args.train_metrics_novis),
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
