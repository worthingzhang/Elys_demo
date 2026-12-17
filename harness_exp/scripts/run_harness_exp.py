#!/usr/bin/env python3
"""Zero-Training 3-Group Layered Visual Harness Experiment Orchestrator (harness_exp).

Strictly isolated inside `harness_exp/` — NEVER mutates any file outside `harness_exp/`.

Experimental Matrix (18 held-out tasks = 6 domains x 3, temperature=0.2, top_p=0.9):
  Two Model Tracks:
    - Track 1 (`8b`) : Local un-finetuned `Qwen/Qwen3-VL-8B-Instruct` (4-bit NF4,
                       ms-swift BF16 ViT/Aligner skip list, GPU 0 exclusive).
                       Group A reuses prior `outputs/eval/` G0 results (read-only copy).
    - Track 2 (`32b`): SiliconFlow API `Qwen/Qwen3-VL-32B-Instruct` (`enable_thinking=False`).
  Three Controlled Groups per Track:
    - Group A: Single-shot blind `buildScene` (`max_new_tokens=2048`).
    - Shared Stage 1: Pure-text `buildLayer1` (`max_new_tokens=1600`), locked via
      `stage1_source_sha256` and shared identically by Group B and Group C!
    - Group B: 3-stage blind incremental (`layer1 -> layer2 -> layer3`) using ONLY
      brief + accepted prior layers + strictly neutral `registry_manifest.json` (0 images).
    - Group C: 3-stage see-as-you-build incremental using 100% identical text context as B
      + ONLY the single latest valid `diag_4view.png` (sliding 1-image window, NEVER an
      error placeholder PNG) + concise 2-4 sentence `<visual_check>`.
  Identical Retry & Rollback Protocol (Group B & Group C):
    - Per layer: if `not exec_ok or not non_blank_ok or has_nan or timed_out`, execute
      at most 1 pure-text lightweight retry (NEVER passing an error placeholder PNG!).
    - If retry still fails: rollback (discard that layer, retain all prior valid layers)
      and proceed to the next stage.
  Cross-Family Bidirectional Judge (`deepseek-ai/DeepSeek-V4.1-Flash`, `enable_thinking=False`):
    - 2 tracks x 3 pairs (`C_vs_A`, `C_vs_B`, `B_vs_A`) x 18 tasks x 2 orders = 216 calls.
    - `Swap-Disagree` retained in denominator N=18; exact two-sided `scipy.stats.binomtest`.
  Dual API Budget Cap:
    - Enforces BOTH incremental spend <= ¥8.00 RMB AND total cumulative ledger <= ¥25.00 RMB
      (`budget_limit_rmb = min(25.0, prior_baseline_rmb + 8.0)`).

CLI Modes:
  --dry-run         Zero-GPU, zero-API unit verification suite.
  --gate-h2-pilot   1-task (`architecture_026`, Track 32B) real payload capture for Gate H2.
  --stage {all,8b,32b,judge,aggregate}
"""

from __future__ import annotations

import argparse
import gc
import hashlib
import json
import multiprocessing as mp
import os
import re
import shutil
import statistics
import subprocess
import sys
import threading
import time
import traceback
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple

import yaml
from PIL import Image
from scipy import stats as scipy_stats

HARNESS_ROOT = Path(__file__).resolve().parent.parent
PROJECT_ROOT = HARNESS_ROOT.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))
if str(HARNESS_ROOT) not in sys.path:
    sys.path.insert(0, str(HARNESS_ROOT))

# Safe HF cache env BEFORE importing torch/transformers
from src.local_vlm import LocalQwen3VL, configure_safe_cache_env  # noqa: E402
from src.api_client import (  # noqa: E402
    SiliconFlowAPIError,
    SiliconFlowAuthError,
    SiliconFlowBudgetExceededError,
    SiliconFlowCircuitBreakerError,
    SiliconFlowClient,
    build_multimodal_user_content,
)
from src.probes import extract_js_code  # noqa: E402
from src.prompts import build_g0_messages  # noqa: E402
from sandbox.render_worker import render_scene  # noqa: E402

from harness_exp.scripts.prompts_layered import (  # noqa: E402
    FORBIDDEN_HEURISTIC_TERMS,
    SYSTEM_HARNESS_JUDGE,
    assert_group_b_vs_c_isolation,
    build_group_b_stage_messages,
    build_group_c_stage_messages,
    build_harness_judge_prompt,
    build_layer_retry_messages,
    build_stage1_messages,
    extract_layer_js,
    extract_text_and_images_from_messages,
    extract_visual_check,
    find_forbidden_terms,
    sanitize_neutral_manifest,
)


# ---------------------------------------------------------------------------
# Constants & Canonical Paths (Strict Isolation inside harness_exp/)
# ---------------------------------------------------------------------------

PARENT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
PARENT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"
PARENT_TEST_TASKS_PATH = PROJECT_ROOT / "data" / "tasks_test.jsonl"
PARENT_LEDGER_PATH = PROJECT_ROOT / "outputs" / "api_usage_ledger.jsonl"
PARENT_EVAL_GEN_PATH = PROJECT_ROOT / "outputs" / "eval" / "generations.jsonl"
PARENT_EVAL_RENDERS_DIR = PROJECT_ROOT / "outputs" / "eval" / "renders"

HARNESS_OUTPUTS_DIR = HARNESS_ROOT / "outputs"
TRACKS_DIR = HARNESS_OUTPUTS_DIR / "tracks"
RENDERS_DIR = HARNESS_OUTPUTS_DIR / "renders"
JUDGE_OUTPUT_PATH = HARNESS_OUTPUTS_DIR / "judge_deepseek.jsonl"
SUMMARY_OUTPUT_PATH = HARNESS_OUTPUTS_DIR / "harness_summary.json"
GATE_H2_AUDIT_PATH = HARNESS_OUTPUTS_DIR / "gate_h2_payload_audit.json"

DOMAINS: Tuple[str, ...] = (
    "architecture",
    "indoor_diorama",
    "machines",
    "nature",
    "scifi_space",
    "interactive_toys",
)
SELECTED_SUFFIXES: Tuple[str, ...] = ("_026", "_027", "_028")

TRACKS: Tuple[str, ...] = ("8b", "32b")
GROUPS: Tuple[str, ...] = ("A", "B", "C")
SCORE_DIMENSIONS: Tuple[str, ...] = (
    "geometry_richness",
    "grounding_vertical",
    "anti_clipping",
    "framing_coverage",
    "ui_responsiveness",
)
JUDGE_PAIRS: Tuple[Tuple[str, str, str], ...] = (
    ("C_vs_A", "C", "A"),
    ("C_vs_B", "C", "B"),
    ("B_vs_A", "B", "A"),
)

MODEL_8B_ID = "Qwen/Qwen3-VL-8B-Instruct"
MODEL_32B_ID = "Qwen/Qwen3-VL-32B-Instruct"
JUDGE_MODEL_ID = "deepseek-ai/DeepSeek-V4.1-Flash"

MS_SWIFT_QWEN3VL_BNB_SKIP_MODULES: List[str] = [
    "model.visual",
    "model.visual.merger",
    "model.visual.deepstack_merger_list",
    "lm_head",
]

DEFAULT_TEMPERATURE = 0.2
DEFAULT_TOP_P = 0.9
DEFAULT_GROUP_A_8B_MAX_TOKENS = 2048
DEFAULT_GROUP_A_32B_MAX_TOKENS = 3072
DEFAULT_GROUP_A_MAX_TOKENS = DEFAULT_GROUP_A_32B_MAX_TOKENS
DEFAULT_LAYER_MAX_TOKENS = 2600
DEFAULT_TEXT_BATCH_SIZE = 8
DEFAULT_VISION_BATCH_SIZE = 4
DEFAULT_MAX_INCREMENTAL_RMB = 8.0
DEFAULT_MAX_TOTAL_RMB = 25.0

_JSON_OBJ_RE = re.compile(r"\{.*\}", re.DOTALL)


# ---------------------------------------------------------------------------
# Generic I/O, Hashing & Judge Parsing Utilities
# ---------------------------------------------------------------------------

def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_yaml(path: Path) -> Dict[str, Any]:
    if not path.is_file():
        return {}
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def load_json(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def write_json_atomic(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    os.replace(tmp, path)


def read_jsonl(path: Path) -> List[Dict[str, Any]]:
    if not path.is_file():
        return []
    rows: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as f:
        for idx, raw in enumerate(f, start=1):
            s = raw.strip()
            if not s:
                continue
            try:
                rows.append(json.loads(s))
            except json.JSONDecodeError as exc:
                print(f"[WARN] Skipping malformed JSONL line {idx} in {path}: {exc}", flush=True)
    return rows


def write_jsonl_atomic(path: Path, rows: Sequence[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def append_jsonl_locked(path: Path, record: Dict[str, Any], lock: Optional[threading.Lock] = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    line = json.dumps(record, ensure_ascii=False) + "\n"
    if lock is not None:
        with lock:
            with path.open("a", encoding="utf-8") as f:
                f.write(line)
                f.flush()
                os.fsync(f.fileno())
    else:
        with path.open("a", encoding="utf-8") as f:
            f.write(line)
            f.flush()
            os.fsync(f.fileno())


def sha256_text(text: str) -> str:
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def is_runnable(probe_or_res: Optional[Mapping[str, Any]]) -> bool:
    if not isinstance(probe_or_res, Mapping):
        return False
    return bool(
        probe_or_res.get("exec_ok", False)
        and probe_or_res.get("non_blank_ok", False)
        and not probe_or_res.get("has_nan", False)
        and not probe_or_res.get("timed_out", False)
    )


def select_18_harness_tasks(tasks_path: Path = PARENT_TEST_TASKS_PATH) -> List[Dict[str, Any]]:
    """Select exact 18 held-out tasks (first 3 per domain: _026, _027, _028)."""
    all_tasks = read_jsonl(tasks_path)
    by_id = {str(t["task_id"]): t for t in all_tasks}
    selected: List[Dict[str, Any]] = []
    for dom in DOMAINS:
        for suf in SELECTED_SUFFIXES:
            tid = f"{dom}{suf}"
            if tid not in by_id:
                raise KeyError(f"Expected harness test task {tid!r} missing from {tasks_path}")
            selected.append(by_id[tid])
    assert len(selected) == 18
    return selected


def compute_harness_budget_limit(
    ledger_path: Path = PARENT_LEDGER_PATH,
    *,
    max_incremental_rmb: float = DEFAULT_MAX_INCREMENTAL_RMB,
    max_total_rmb: float = DEFAULT_MAX_TOTAL_RMB,
) -> Dict[str, Any]:
    """Compute dual-cap budget fuse: min(25.0, prior_baseline + 8.0) directly from ledger."""
    rows = read_jsonl(ledger_path)
    prior_baseline = 0.0
    harness_spent = 0.0
    harness_by_phase: Dict[str, Dict[str, Any]] = {}

    for rec in rows:
        phase = str(rec.get("phase") or "unknown")
        cost = float(rec.get("estimated_cost_rmb") or 0.0)
        if phase.startswith("harness_"):
            harness_spent += cost
            b = harness_by_phase.setdefault(
                phase,
                {"calls_ok": 0, "calls_err": 0, "prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0, "cost_rmb": 0.0},
            )
            if rec.get("status") == "ok":
                b["calls_ok"] += 1
            else:
                b["calls_err"] += 1
            b["prompt_tokens"] += int(rec.get("prompt_tokens") or 0)
            b["completion_tokens"] += int(rec.get("completion_tokens") or 0)
            b["total_tokens"] += int(rec.get("total_tokens") or 0)
            b["cost_rmb"] += cost
        else:
            prior_baseline += cost

    for b in harness_by_phase.values():
        b["cost_rmb"] = round(b["cost_rmb"], 6)

    prior_baseline = round(prior_baseline, 6)
    harness_spent = round(harness_spent, 6)
    cum_total = round(prior_baseline + harness_spent, 6)
    budget_limit = round(min(float(max_total_rmb), prior_baseline + float(max_incremental_rmb)), 6)
    remaining = round(max(0.0, budget_limit - cum_total), 6)

    return {
        "ledger_path": str(ledger_path.resolve()),
        "prior_baseline_rmb": prior_baseline,
        "harness_incremental_rmb": harness_spent,
        "cumulative_total_rmb": cum_total,
        "max_incremental_cap_rmb": float(max_incremental_rmb),
        "max_total_cap_rmb": float(max_total_rmb),
        "effective_budget_limit_rmb": budget_limit,
        "remaining_budget_rmb": remaining,
        "harness_by_phase": harness_by_phase,
    }


def parse_judge_json(raw_text: str) -> Tuple[str, str]:
    text = (raw_text or "").strip()
    if not text:
        return "INVALID", "empty_response"
    cleaned = re.sub(r"^```(?:json)?\s*", "", text, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip()
    obj = None
    try:
        obj = json.loads(cleaned)
    except Exception:
        m = _JSON_OBJ_RE.search(cleaned)
        if m:
            try:
                obj = json.loads(m.group(0))
            except Exception:
                obj = None
    if isinstance(obj, dict):
        w = str(obj.get("winner", "")).strip().upper()
        r = str(obj.get("reason", "")).strip()
        if w in {"A", "B", "TIE"}:
            return w, r
        if w in {"CANDIDATE A", "LEFT"}:
            return "A", r
        if w in {"CANDIDATE B", "RIGHT"}:
            return "B", r
        return "INVALID", f"unexpected_winner={w!r} | {r}"
    m_w = re.search(r'"winner"\s*:\s*"(A|B|TIE)"', cleaned, flags=re.IGNORECASE)
    if m_w:
        w = m_w.group(1).upper()
        m_r = re.search(r'"reason"\s*:\s*"(.*)', cleaned, flags=re.DOTALL)
        r = m_r.group(1).strip().rstrip('"} ') if m_r else ""
        return w, r[:400]
    return "INVALID", f"unparseable_json: {cleaned[:200]}"


def map_judge_winner(winner_raw: str, order: str) -> str:
    w = (winner_raw or "").strip().upper()
    if w == "TIE":
        return "TIE"
    if order == "AB":
        return "left" if w == "A" else ("right" if w == "B" else "INVALID")
    if order == "BA":
        return "right" if w == "A" else ("left" if w == "B" else "INVALID")
    return "INVALID"


def resolve_bidirectional_verdict(ab_mapped: str, ba_mapped: str) -> str:
    valid = {"left", "right", "TIE"}
    if ab_mapped not in valid or ba_mapped not in valid:
        return "invalid"
    if ab_mapped == "left" and ba_mapped == "left":
        return "left_win"
    if ab_mapped == "right" and ba_mapped == "right":
        return "right_win"
    if ab_mapped == "TIE" and ba_mapped == "TIE":
        return "tie"
    return "swap_disagree"


def build_concise_layer_error(render_res: Mapping[str, Any], stage: int) -> str:
    """Build strictly neutral runtime error text for pure-text layer retry (NO StateProbe warnings!)."""
    if bool(render_res.get("timed_out", False)):
        return "Layer execution timed out (possible infinite loop or runaway geometry loop)."
    if not bool(render_res.get("exec_ok", False)):
        lr = render_res.get("layer_results") or {}
        st_info = lr.get(str(stage)) or lr.get(stage) or {}
        if isinstance(st_info, Mapping) and st_info.get("error"):
            return f"JavaScript error in buildLayer{stage}: {str(st_info['error'])[:360]}"
        probe = render_res.get("probe_report") if isinstance(render_res.get("probe_report"), Mapping) else render_res
        errs = list(probe.get("page_errors") or []) + list(probe.get("console_errors") or [])
        if errs:
            return "JavaScript runtime error: " + " | ".join(str(e)[:180] for e in errs[:2])
        return f"buildLayer{stage} failed to execute cleanly."
    if bool(render_res.get("has_nan", False)):
        return f"buildLayer{stage} produced NaN or Infinity transform/vertex values."
    if not bool(render_res.get("non_blank_ok", False)):
        return "Scene rendered blank canvas (insufficient visible geometry or camera/lighting issue)."
    return "Layer render validation failed."


def check_orphan_sandbox_chrome() -> int:
    try:
        out = subprocess.check_output(["ps", "-eo", "pid,args"], text=True)
        hits = [
            line for line in out.splitlines()
            if "threejs_render_" in line or "layered_render_" in line or ("chrome" in line.lower() and "swiftshader" in line.lower())
        ]
        return len(hits)
    except Exception:
        return -1


# ---------------------------------------------------------------------------
# Pure Retry/Rollback State Machine (Unit-Tested in --dry-run)
# ---------------------------------------------------------------------------

def decide_stage_transition(
    *,
    stage: int,
    prev_active_layers: Dict[int, str],
    prev_valid_dir: Optional[str],
    prev_valid_manifest: Optional[Dict[str, Any]],
    prev_valid_diag_4view: Optional[str],
    attempt0_code: str,
    attempt0_render: Mapping[str, Any],
    attempt1_code: Optional[str] = None,
    attempt1_render: Optional[Mapping[str, Any]] = None,
    stage_dir: str = "",
) -> Dict[str, Any]:
    """Pure deterministic state transition for per-layer commit, 1-retry, or rollback."""
    if is_runnable(attempt0_render):
        new_layers = dict(prev_active_layers)
        new_layers[stage] = attempt0_code
        manifest = sanitize_neutral_manifest(attempt0_render.get("registry_manifest"))
        diag_p = str(Path(stage_dir) / "diag_4view.png") if stage_dir else prev_valid_diag_4view
        return {
            "stage": stage,
            "accepted": True,
            "retried": False,
            "rolled_back": False,
            "active_layers": new_layers,
            "accepted_code": attempt0_code,
            "effective_render": dict(attempt0_render),
            "latest_valid_dir": stage_dir or prev_valid_dir,
            "latest_valid_manifest": manifest,
            "latest_valid_diag_4view": diag_p,
            "retry_error_text": None,
        }

    err0 = build_concise_layer_error(attempt0_render, stage)
    if attempt1_render is not None and is_runnable(attempt1_render):
        new_layers = dict(prev_active_layers)
        new_layers[stage] = attempt1_code or ""
        manifest = sanitize_neutral_manifest(attempt1_render.get("registry_manifest"))
        diag_p = str(Path(stage_dir) / "diag_4view.png") if stage_dir else prev_valid_diag_4view
        return {
            "stage": stage,
            "accepted": True,
            "retried": True,
            "rolled_back": False,
            "active_layers": new_layers,
            "accepted_code": attempt1_code or "",
            "effective_render": dict(attempt1_render),
            "latest_valid_dir": stage_dir or prev_valid_dir,
            "latest_valid_manifest": manifest,
            "latest_valid_diag_4view": diag_p,
            "retry_error_text": err0,
        }

    # Rollback: discard failed layer, preserve all prior valid layers, manifest & valid diag_4view!
    return {
        "stage": stage,
        "accepted": False,
        "retried": attempt1_render is not None,
        "rolled_back": True,
        "active_layers": dict(prev_active_layers),
        "accepted_code": None,
        "effective_render": dict(attempt1_render or attempt0_render),
        "latest_valid_dir": prev_valid_dir,
        "latest_valid_manifest": sanitize_neutral_manifest(prev_valid_manifest) if prev_valid_manifest else None,
        "latest_valid_diag_4view": prev_valid_diag_4view,  # NEVER replaced with error placeholder PNG!
        "retry_error_text": err0,
    }


def _copy_dir_clean(src: Path, dst: Path) -> None:
    if dst.resolve() == src.resolve():
        return
    if dst.exists():
        shutil.rmtree(dst)
    shutil.copytree(src, dst)


# ---------------------------------------------------------------------------
# Isolated CPU Render Pool Workers (Spawn-Safe)
# ---------------------------------------------------------------------------

def _layered_render_worker(args: Tuple[str, Dict[int, str], str, int]) -> Tuple[str, Dict[str, Any]]:
    key, layers, out_dir, timeout_s = args
    from harness_exp.sandbox_layered.render_layered import render_layered_scene

    res = render_layered_scene(
        layers=layers,
        output_dir=out_dir,
        task_id=key,
        timeout_s=timeout_s,
    )
    return key, res


def _single_render_worker(args: Tuple[str, str, str, int]) -> Tuple[str, Dict[str, Any]]:
    key, code_js, out_dir, timeout_s = args
    probe = render_scene(
        code_js=code_js,
        output_dir=out_dir,
        task_id=key,
        timeout_s=timeout_s,
    )
    return key, probe


def run_layered_render_pool(
    jobs: Sequence[Tuple[str, Dict[int, str], str, int]],
    *,
    max_workers: int = 8,
) -> Dict[str, Dict[str, Any]]:
    if not jobs:
        return {}
    results: Dict[str, Dict[str, Any]] = {}
    ctx = mp.get_context("spawn")
    with ProcessPoolExecutor(max_workers=max(1, min(int(max_workers), len(jobs))), mp_context=ctx) as pool:
        futs = {pool.submit(_layered_render_worker, j): j[0] for j in jobs}
        for fut in as_completed(futs):
            k, res = fut.result()
            results[k] = res
    return results


def run_single_render_pool(
    jobs: Sequence[Tuple[str, str, str, int]],
    *,
    max_workers: int = 8,
) -> Dict[str, Dict[str, Any]]:
    if not jobs:
        return {}
    results: Dict[str, Dict[str, Any]] = {}
    ctx = mp.get_context("spawn")
    with ProcessPoolExecutor(max_workers=max(1, min(int(max_workers), len(jobs))), mp_context=ctx) as pool:
        futs = {pool.submit(_single_render_worker, j): j[0] for j in jobs}
        for fut in as_completed(futs):
            k, res = fut.result()
            results[k] = res
    return results


# ---------------------------------------------------------------------------
# Local Qwen3-VL-8B Left-Padded Batched Engine (Reusing Read-Only LocalQwen3VL)
# ---------------------------------------------------------------------------

def _resolve_local_hf_snapshot(model_id: str, config: Dict[str, Any]) -> str:
    cache_env = configure_safe_cache_env(config)
    if Path(model_id).exists():
        return str(Path(model_id).resolve())
    hf_hub_dir = Path(cache_env["HF_HUB_CACHE"])
    repo_dir = hf_hub_dir / ("models--" + model_id.replace("/", "--")) / "snapshots"
    if repo_dir.is_dir():
        for snap in sorted(repo_dir.iterdir()):
            if snap.is_dir() and (snap / "config.json").is_file() and list(snap.glob("*.safetensors")):
                return str(snap.resolve())
    return model_id


def _trim_generated_ids(token_ids: Sequence[int], eos_ids: set[int], pad_id: int) -> List[int]:
    out: List[int] = []
    for tok in token_ids:
        t = int(tok)
        if t in eos_ids:
            break
        out.append(t)
    while out and out[-1] == pad_id:
        out.pop()
    return out


class HarnessQwen3VL(LocalQwen3VL):
    """Base Qwen3-VL-8B-Instruct 4-bit engine with BF16 ViT/Aligner & left-padded batching."""

    def _resolve_model_source(self) -> str:
        return _resolve_local_hf_snapshot(self.model_id, self._config)

    def load(self) -> None:
        import torch
        from transformers import AutoProcessor, BitsAndBytesConfig

        try:
            from transformers import Qwen3VLForConditionalGeneration as ModelCls
        except ImportError:
            from transformers import AutoModelForImageTextToText as ModelCls

        model_source = self._resolve_model_source()
        device_map = self._get_device_map()

        load_kwargs: Dict[str, Any] = {
            "device_map": device_map,
            "trust_remote_code": True,
        }
        if self.quant_bits == 4:
            load_kwargs["quantization_config"] = BitsAndBytesConfig(
                load_in_4bit=True,
                bnb_4bit_quant_type="nf4",
                bnb_4bit_compute_dtype=torch.bfloat16,
                bnb_4bit_use_double_quant=True,
                llm_int8_skip_modules=list(MS_SWIFT_QWEN3VL_BNB_SKIP_MODULES),
            )
            load_kwargs["dtype"] = torch.bfloat16
        else:
            load_kwargs["dtype"] = torch.bfloat16 if torch.cuda.is_available() else torch.float32

        self.processor = AutoProcessor.from_pretrained(
            model_source,
            min_pixels=self.min_pixels,
            max_pixels=self.max_pixels,
            trust_remote_code=True,
        )
        try:
            self.base_model = ModelCls.from_pretrained(model_source, **load_kwargs)
        except TypeError:
            dtype_val = load_kwargs.pop("dtype", torch.bfloat16)
            load_kwargs["torch_dtype"] = dtype_val
            self.base_model = ModelCls.from_pretrained(model_source, **load_kwargs)
        self.base_model.eval()
        self.model = self.base_model

    def generate_batch_padded(
        self,
        batch_messages: Sequence[List[Dict[str, Any]]],
        *,
        temperature: float = DEFAULT_TEMPERATURE,
        top_p: float = DEFAULT_TOP_P,
        max_new_tokens: int = DEFAULT_LAYER_MAX_TOKENS,
        expect_image_per_sample: bool = False,
        seed: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        import torch
        from src.local_vlm import _normalize_messages_and_images

        if self.model is None or self.processor is None:
            self.load()
        if not batch_messages:
            return []

        tokenizer = self.processor.tokenizer
        orig_pad_side = getattr(tokenizer, "padding_side", "right")
        tokenizer.padding_side = "left"
        if tokenizer.pad_token_id is None:
            tokenizer.pad_token_id = tokenizer.eos_token_id
        pad_id = int(tokenizer.pad_token_id)

        eos_cfg = getattr(self.model.generation_config, "eos_token_id", None)
        if isinstance(eos_cfg, (list, tuple)):
            eos_ids = {int(x) for x in eos_cfg}
        elif eos_cfg is not None:
            eos_ids = {int(eos_cfg)}
        else:
            eos_ids = {int(tokenizer.eos_token_id)} if tokenizer.eos_token_id is not None else set()

        prompt_texts: List[str] = []
        flat_images: List[Any] = []
        for msgs in batch_messages:
            norm_msgs, pil_imgs = _normalize_messages_and_images(
                msgs, images=None, min_pixels=self.min_pixels, max_pixels=self.max_pixels
            )
            prompt_texts.append(
                self.processor.apply_chat_template(norm_msgs, tokenize=False, add_generation_prompt=True)
            )
            if expect_image_per_sample and len(pil_imgs) != 1:
                raise ValueError(f"Expected 1 image per multimodal sample, got {len(pil_imgs)}")
            if (not expect_image_per_sample) and len(pil_imgs) != 0:
                raise ValueError(f"Expected 0 images for text-only batch, got {len(pil_imgs)}")
            flat_images.extend(pil_imgs)

        try:
            proc_kwargs: Dict[str, Any] = {"text": prompt_texts, "padding": True, "return_tensors": "pt"}
            if flat_images:
                proc_kwargs["images"] = flat_images
            inputs = self.processor(**proc_kwargs)
            if expect_image_per_sample:
                img_pad_id = tokenizer.convert_tokens_to_ids("<|image_pad|>")
                for bi in range(len(batch_messages)):
                    n_img = int((inputs["input_ids"][bi] == img_pad_id).sum().item())
                    if n_img != self.image_max_token_num:
                        raise AssertionError(f"Sample {bi} image_pad_tokens={n_img} != {self.image_max_token_num}")

            model_device = next(self.model.parameters()).device
            inputs = {k: v.to(model_device) if hasattr(v, "to") else v for k, v in inputs.items()}
            padded_len = int(inputs["input_ids"].shape[1])

            if seed is not None:
                torch.manual_seed(int(seed))
                if torch.cuda.is_available():
                    torch.cuda.manual_seed_all(int(seed))

            use_sample = float(temperature) > 0.0
            gen_kwargs: Dict[str, Any] = {
                "max_new_tokens": int(max_new_tokens),
                "do_sample": use_sample,
                "pad_token_id": pad_id,
            }
            if use_sample:
                gen_kwargs["temperature"] = float(temperature)
                gen_kwargs["top_p"] = float(top_p)

            t0 = time.monotonic()
            with torch.inference_mode():
                out_ids = self.model.generate(**inputs, **gen_kwargs)
            batch_lat = time.monotonic() - t0
            per_lat = round(batch_lat / len(batch_messages), 4)

            results: List[Dict[str, Any]] = []
            for bi in range(len(batch_messages)):
                p_toks = int(inputs["attention_mask"][bi].sum().item())
                raw_gen = out_ids[bi][padded_len:].tolist()
                clean_ids = _trim_generated_ids(raw_gen, eos_ids, pad_id)
                results.append({
                    "text": tokenizer.decode(clean_ids, skip_special_tokens=True),
                    "prompt_tokens": p_toks,
                    "completion_tokens": len(clean_ids),
                    "latency_s": per_lat,
                    "batch_latency_s": round(batch_lat, 4),
                    "batch_size": len(batch_messages),
                })
            del inputs, out_ids
            return results
        finally:
            tokenizer.padding_side = orig_pad_side


def _release_gpu_memory() -> None:
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass


def run_local_8b_batch(
    keyed_requests: Sequence[Tuple[str, List[Dict[str, Any]], bool]],
    *,
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    label: str,
    text_batch_size: int = DEFAULT_TEXT_BATCH_SIZE,
    vision_batch_size: int = DEFAULT_VISION_BATCH_SIZE,
    temperature: float = DEFAULT_TEMPERATURE,
    top_p: float = DEFAULT_TOP_P,
    max_new_tokens: int = DEFAULT_LAYER_MAX_TOKENS,
    base_seed: int = 42,
) -> Dict[str, Dict[str, Any]]:
    """Load fresh Base 8B once, execute text & multimodal batches cleanly, and unload GPU."""
    if not keyed_requests:
        return {}
    import torch

    configure_safe_cache_env(config)
    hw = resolved.get("hardware") or {}
    gpu_idx = hw.get("selected_gpu_index", 0)
    if gpu_idx is not None and "CUDA_VISIBLE_DEVICES" not in os.environ:
        os.environ["CUDA_VISIBLE_DEVICES"] = str(int(gpu_idx))

    text_reqs = [(k, m) for (k, m, has_img) in keyed_requests if not has_img]
    vis_reqs = [(k, m) for (k, m, has_img) in keyed_requests if has_img]

    out: Dict[str, Dict[str, Any]] = {}
    vlm = HarnessQwen3VL(
        model_id=MODEL_8B_ID,
        quant_bits=4,
        lora_path=None,
        device_index=gpu_idx,
        config_path=PARENT_CONFIG_PATH,
        resolved_models_path=PARENT_RESOLVED_PATH,
        load_immediately=True,
    )
    try:
        for sub_label, reqs, is_vis, init_bs in (
            (f"{label}:text", text_reqs, False, text_batch_size),
            (f"{label}:vis", vis_reqs, True, vision_batch_size),
        ):
            if not reqs:
                continue
            sorted_reqs = sorted(reqs, key=lambda pair: len(json.dumps(pair[1], ensure_ascii=False)))
            cur_bs = max(1, int(init_bs))
            idx = 0
            total = len(sorted_reqs)
            t0_all = time.monotonic()
            while idx < total:
                chunk = sorted_reqs[idx : idx + cur_bs]
                try:
                    res_list = vlm.generate_batch_padded(
                        [m for _, m in chunk],
                        temperature=temperature,
                        top_p=top_p,
                        max_new_tokens=max_new_tokens,
                        expect_image_per_sample=is_vis,
                        seed=base_seed + idx * 31,
                    )
                    gen_toks = sum(r["completion_tokens"] for r in res_list)
                    blat = res_list[0]["batch_latency_s"]
                    for (k, _), r in zip(chunk, res_list):
                        out[k] = r
                    idx += len(chunk)
                    tps = gen_toks / max(blat, 1e-3)
                    vram = torch.cuda.memory_allocated() / (1024**3) if torch.cuda.is_available() else 0.0
                    print(
                        f"  [8B:{sub_label}] {idx:2d}/{total} (last={chunk[-1][0]}) | "
                        f"bs={len(chunk)} | {blat:.1f}s ({tps:.1f} tok/s) | VRAM={vram:.2f}GiB",
                        flush=True,
                    )
                    if torch.cuda.is_available():
                        torch.cuda.empty_cache()
                except torch.cuda.OutOfMemoryError:
                    print(f"[8B:{sub_label}:WARN] CUDA OOM at bs={cur_bs}; halving batch_size.", flush=True)
                    _release_gpu_memory()
                    if cur_bs == 1:
                        raise
                    cur_bs = max(1, cur_bs // 2)
            print(f"  [8B:{sub_label}] Finished {total} items in {time.monotonic() - t0_all:.1f}s.", flush=True)
    finally:
        vlm.unload()
        del vlm
        _release_gpu_memory()
    return out


# ---------------------------------------------------------------------------
# Payload Redaction Helper (Gate H2 Audit)
# ---------------------------------------------------------------------------

def redact_messages_for_audit(
    messages: Sequence[Mapping[str, Any]],
    image_path: Optional[Path] = None,
) -> List[Dict[str, Any]]:
    """Redact base64 image payloads to SHA-256 + path + dimensions while keeping ALL text verbatim."""
    redacted: List[Dict[str, Any]] = []
    img_meta: Optional[Dict[str, Any]] = None
    if image_path is not None and image_path.is_file():
        with Image.open(image_path) as im:
            w, h = im.size
        img_meta = {
            "image_path": str(image_path.resolve()),
            "sha256": sha256_file(image_path),
            "width": w,
            "height": h,
            "file_bytes": image_path.stat().st_size,
        }

    for msg in messages:
        role = msg.get("role")
        content = msg.get("content")
        if isinstance(content, str):
            redacted.append({"role": role, "content": content})
        elif isinstance(content, list):
            new_blocks: List[Dict[str, Any]] = []
            for blk in content:
                btype = blk.get("type")
                if btype == "image_url":
                    url = str((blk.get("image_url") or {}).get("url", ""))
                    new_blocks.append({
                        "type": "image_url",
                        "redacted_base64_len": len(url),
                        "image_meta": img_meta,
                    })
                elif btype == "image":
                    new_blocks.append({
                        "type": "image",
                        "image_meta": img_meta or {"image_path": str(blk.get("image"))},
                    })
                else:
                    new_blocks.append(dict(blk))
            redacted.append({"role": role, "content": new_blocks})
        else:
            redacted.append({"role": role, "content": content})
    return redacted


# ---------------------------------------------------------------------------
# Track 1 (8B) & Track 2 (32B) Execution Engines
# ---------------------------------------------------------------------------

def copy_8b_group_a_from_prior(tasks: Sequence[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    """Read-only copy of prior 8B G0 results into harness_exp/outputs/ (Group 8b_A)."""
    out_jsonl = TRACKS_DIR / "8b_A.jsonl"
    existing = {str(r["task_id"]): r for r in read_jsonl(out_jsonl) if r.get("task_id")}
    if len(existing) >= len(tasks) and all(t["task_id"] in existing for t in tasks):
        print(f"[8B:Group A] All {len(tasks)} Group A records already copied.", flush=True)
        return existing

    prior_rows = read_jsonl(PARENT_EVAL_GEN_PATH)
    g0_map = {
        str(r["task_id"]): r
        for r in prior_rows
        if r.get("group") == "G0" and r.get("task_id")
    }

    records: List[Dict[str, Any]] = []
    for task in tasks:
        tid = str(task["task_id"])
        g0 = g0_map.get(tid)
        if g0 is None:
            raise FileNotFoundError(f"Missing prior G0 record for {tid} in {PARENT_EVAL_GEN_PATH}")
        src_rdir = PARENT_EVAL_RENDERS_DIR / f"{tid}_G0"
        if not (src_rdir / "probe_report.json").is_file():
            raise FileNotFoundError(f"Missing prior G0 render dir {src_rdir}")

        dst_final = RENDERS_DIR / "8b" / f"{tid}_A" / "final"
        _copy_dir_clean(src_rdir, dst_final)
        probe = load_json(dst_final / "probe_report.json")
        code_js = (dst_final / "scene.js").read_text(encoding="utf-8")

        rec = {
            "track": "8b",
            "group": "A",
            "task_id": tid,
            "domain": str(task["domain"]),
            "title": str(task.get("title", "")),
            "model_id": MODEL_8B_ID,
            "source_reused_from": str(src_rdir.resolve()),
            "code_js": code_js,
            "code_sha256": sha256_text(code_js),
            "final_dir": str(dst_final.resolve()),
            "probe_report": probe,
            "exec_ok": bool(probe.get("exec_ok", False)),
            "non_blank_ok": bool(probe.get("non_blank_ok", False)),
            "has_nan": bool(probe.get("has_nan", False)),
            "timed_out": bool(probe.get("timed_out", False)),
            "runnable": is_runnable(probe),
            "probe_score": float(probe.get("probe_score", 0.0)),
            "end_to_end_prompt_tokens": int(g0.get("prompt_tokens", 0)),
            "end_to_end_completion_tokens": int(g0.get("completion_tokens", 0)),
            "end_to_end_total_tokens": int(g0.get("total_tokens", 0)),
            "end_to_end_latency_s": float(g0.get("latency_s", 0.0)),
            "retry_count": 0,
            "rollback_count": 0,
            "rollback_stages": [],
            "active_layers": [],
            "timestamp_utc": utc_now_iso(),
        }
        records.append(rec)
        existing[tid] = rec

    write_jsonl_atomic(out_jsonl, records)
    print(f"[8B:Group A] Copied {len(records)} read-only G0 baselines -> {out_jsonl}", flush=True)
    return existing


def _finalize_group_record(
    *,
    track: str,
    group: str,
    model_id: str,
    task: Dict[str, Any],
    stage1_source_sha256: str,
    stage_logs: Dict[int, Dict[str, Any]],
    state: Dict[str, Any],
    group_root_dir: Path,
) -> Dict[str, Any]:
    """Copy final render into `{group_root_dir}/final/` and build canonical track JSONL record."""
    final_dir = group_root_dir / "final"
    src_final = Path(state["latest_valid_dir"]) if state.get("latest_valid_dir") else (group_root_dir / "stage3")
    _copy_dir_clean(src_final, final_dir)

    probe = load_json(final_dir / "probe_report.json")
    manifest = sanitize_neutral_manifest(
        load_json(final_dir / "registry_manifest.json") if (final_dir / "registry_manifest.json").is_file() else state.get("latest_valid_manifest")
    )

    e2e_pt = sum(int(stage_logs[s].get("prompt_tokens_total", 0)) for s in (1, 2, 3))
    e2e_ct = sum(int(stage_logs[s].get("completion_tokens_total", 0)) for s in (1, 2, 3))
    e2e_lat = round(sum(float(stage_logs[s].get("latency_s_total", 0.0)) for s in (1, 2, 3)), 4)
    retries = sum(1 for s in (1, 2, 3) if stage_logs[s].get("retried"))
    rollbacks = [s for s in (1, 2, 3) if stage_logs[s].get("rolled_back")]

    return {
        "track": track,
        "group": group,
        "task_id": str(task["task_id"]),
        "domain": str(task["domain"]),
        "title": str(task.get("title", "")),
        "model_id": model_id,
        "stage1_source_sha256": stage1_source_sha256,
        "active_layers": sorted(int(k) for k in state["active_layers"].keys()),
        "layers_code": {str(k): v for k, v in sorted(state["active_layers"].items())},
        "stages": {str(s): stage_logs[s] for s in (1, 2, 3)},
        "final_dir": str(final_dir.resolve()),
        "probe_report": probe,
        "registry_manifest": manifest,
        "exec_ok": bool(probe.get("exec_ok", False)),
        "non_blank_ok": bool(probe.get("non_blank_ok", False)),
        "has_nan": bool(probe.get("has_nan", False)),
        "timed_out": bool(probe.get("timed_out", False)),
        "runnable": is_runnable(probe),
        "probe_score": float(probe.get("probe_score", 0.0)),
        "end_to_end_prompt_tokens": e2e_pt,
        "end_to_end_completion_tokens": e2e_ct,
        "end_to_end_total_tokens": e2e_pt + e2e_ct,
        "end_to_end_latency_s": e2e_lat,
        "retry_count": retries,
        "rollback_count": len(rollbacks),
        "rollback_stages": rollbacks,
        "timestamp_utc": utc_now_iso(),
    }


def _apply_stage_filesystem_commit(
    *,
    stage: int,
    stage_dir: Path,
    transition: Dict[str, Any],
    prev_valid_dir: Optional[str],
    group_root_dir: Path,
) -> None:
    """Keep stage{s}/ consistent with post-rollback state & archive failed attempts cleanly."""
    if transition["rolled_back"]:
        failed_archive = group_root_dir / f"stage{stage}_failed"
        if stage_dir.is_dir():
            _copy_dir_clean(stage_dir, failed_archive)
        if prev_valid_dir and Path(prev_valid_dir).is_dir():
            _copy_dir_clean(Path(prev_valid_dir), stage_dir)
        write_json_atomic(
            stage_dir / "rollback_note.json",
            {
                "stage": stage,
                "rolled_back": True,
                "retry_error_text": transition.get("retry_error_text"),
                "preserved_active_layers": sorted(int(k) for k in transition["active_layers"].keys()),
            },
        )


def run_track_8b(
    tasks: Sequence[Dict[str, Any]],
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    *,
    text_batch_size: int = DEFAULT_TEXT_BATCH_SIZE,
    vision_batch_size: int = DEFAULT_VISION_BATCH_SIZE,
    render_workers: int = 8,
    render_timeout_s: int = 25,
) -> None:
    """Execute Track 1 (8B local GPU 0) for Groups A, Shared Stage 1, B, and C."""
    base_seed = int((config.get("project") or {}).get("seed", 42))

    # 1. Group A (read-only copy from prior G0)
    copy_8b_group_a_from_prior(tasks)

    # 2. Shared Stage 1 (8b_shared_stage1.jsonl)
    s1_jsonl = TRACKS_DIR / "8b_shared_stage1.jsonl"
    s1_map = {str(r["task_id"]): r for r in read_jsonl(s1_jsonl) if r.get("task_id")}
    pending_s1 = [t for t in tasks if str(t["task_id"]) not in s1_map]

    if pending_s1:
        print(f"\n[8B:Shared Stage 1] Generating Stage 1 for {len(pending_s1)} tasks...", flush=True)
        req0 = [(str(t["task_id"]), build_stage1_messages(str(t["brief"])), False) for t in pending_s1]
        gen0 = run_local_8b_batch(
            req0,
            config=config,
            resolved=resolved,
            label="S1_try0",
            text_batch_size=text_batch_size,
            vision_batch_size=vision_batch_size,
            max_new_tokens=DEFAULT_LAYER_MAX_TOKENS,
            base_seed=base_seed + 1100,
        )
        codes0: Dict[str, str] = {}
        render_jobs0: List[Tuple[str, Dict[int, str], str, int]] = []
        for t in pending_s1:
            tid = str(t["task_id"])
            code0 = extract_layer_js(gen0[tid]["text"], stage=1)
            codes0[tid] = code0
            s1_dir = RENDERS_DIR / "8b" / f"{tid}_shared_stage1"
            render_jobs0.append((tid, {1: code0}, str(s1_dir.resolve()), render_timeout_s))
        ren0 = run_layered_render_pool(render_jobs0, max_workers=render_workers)

        # Pure-text retry for any failed Stage 1
        failed_s1 = [t for t in pending_s1 if not is_runnable(ren0[str(t["task_id"])])]
        gen1: Dict[str, Dict[str, Any]] = {}
        codes1: Dict[str, str] = {}
        ren1: Dict[str, Dict[str, Any]] = {}
        if failed_s1:
            print(f"[8B:Shared Stage 1] Pure-text retry for {len(failed_s1)} failed Stage 1 tasks...", flush=True)
            req1 = []
            for t in failed_s1:
                tid = str(t["task_id"])
                err_txt = build_concise_layer_error(ren0[tid], stage=1)
                msgs_r = build_layer_retry_messages(1, str(t["brief"]), codes0[tid], err_txt, {}, None)
                req1.append((tid, msgs_r, False))
            gen1 = run_local_8b_batch(
                req1,
                config=config,
                resolved=resolved,
                label="S1_retry",
                text_batch_size=text_batch_size,
                vision_batch_size=vision_batch_size,
                max_new_tokens=DEFAULT_LAYER_MAX_TOKENS,
                base_seed=base_seed + 1200,
            )
            rjobs1 = []
            for t in failed_s1:
                tid = str(t["task_id"])
                c1 = extract_layer_js(gen1[tid]["text"], stage=1)
                codes1[tid] = c1
                s1_dir = RENDERS_DIR / "8b" / f"{tid}_shared_stage1"
                rjobs1.append((tid, {1: c1}, str(s1_dir.resolve()), render_timeout_s))
            ren1 = run_layered_render_pool(rjobs1, max_workers=render_workers)

        for t in pending_s1:
            tid = str(t["task_id"])
            s1_dir = RENDERS_DIR / "8b" / f"{tid}_shared_stage1"
            tr = decide_stage_transition(
                stage=1,
                prev_active_layers={},
                prev_valid_dir=None,
                prev_valid_manifest=None,
                prev_valid_diag_4view=None,
                attempt0_code=codes0[tid],
                attempt0_render=ren0[tid],
                attempt1_code=codes1.get(tid),
                attempt1_render=ren1.get(tid),
                stage_dir=str(s1_dir.resolve()),
            )
            eff_probe = (tr["effective_render"].get("probe_report") or tr["effective_render"]) if tr["accepted"] else (ren1.get(tid, ren0[tid]).get("probe_report") or ren1.get(tid, ren0[tid]))
            pt_tot = int(gen0[tid]["prompt_tokens"]) + int((gen1.get(tid) or {}).get("prompt_tokens", 0))
            ct_tot = int(gen0[tid]["completion_tokens"]) + int((gen1.get(tid) or {}).get("completion_tokens", 0))
            lat_tot = round(float(gen0[tid]["latency_s"]) + float((gen1.get(tid) or {}).get("latency_s", 0.0)), 4)

            s1_rec = {
                "task_id": tid,
                "stage": 1,
                "accepted": tr["accepted"],
                "retried": tr["retried"],
                "rolled_back": tr["rolled_back"],
                "accepted_code": tr["accepted_code"] or "",
                "stage1_source_sha256": sha256_text(tr["accepted_code"] or codes1.get(tid, codes0[tid])),
                "stage1_dir": str(s1_dir.resolve()),
                "latest_valid_dir": tr["latest_valid_dir"],
                "latest_valid_manifest": tr["latest_valid_manifest"],
                "latest_valid_diag_4view": tr["latest_valid_diag_4view"],
                "probe_score": float(eff_probe.get("probe_score", 0.0)) if tr["accepted"] else 0.0,
                "runnable": bool(tr["accepted"]),
                "retry_error_text": tr["retry_error_text"],
                "prompt_tokens_total": pt_tot,
                "completion_tokens_total": ct_tot,
                "latency_s_total": lat_tot,
                "visual_check": "",
                "image_used": None,
                "image_sha256": None,
            }
            s1_map[tid] = s1_rec
            append_jsonl_locked(s1_jsonl, s1_rec)
        write_jsonl_atomic(s1_jsonl, [s1_map[str(t["task_id"])] for t in tasks])
        print(
            f"[8B:Shared Stage 1] Complete: runnable={sum(1 for t in tasks if s1_map[t['task_id']]['runnable'])}/{len(tasks)} "
            f"(orphan_chrome={check_orphan_sandbox_chrome()})",
            flush=True,
        )
    else:
        print(f"[8B:Shared Stage 1] All {len(tasks)} Shared Stage 1 tasks already cached.", flush=True)

    # 3. Group B (blind) & Group C (visual) Stage 2 -> Stage 3
    for group in ("B", "C"):
        grp_jsonl = TRACKS_DIR / f"8b_{group}.jsonl"
        done_map = {str(r["task_id"]): r for r in read_jsonl(grp_jsonl) if r.get("task_id")}
        pending = [t for t in tasks if str(t["task_id"]) not in done_map]
        if not pending:
            print(f"[8B:Group {group}] All {len(tasks)} tasks already completed.", flush=True)
            continue

        print(f"\n[8B:Group {group}] Running Stages 2 & 3 for {len(pending)} tasks...", flush=True)
        # Initialize per-task state from exact Shared Stage 1
        states: Dict[str, Dict[str, Any]] = {}
        stage_logs: Dict[str, Dict[int, Dict[str, Any]]] = {}
        for t in pending:
            tid = str(t["task_id"])
            s1 = s1_map[tid]
            g_root = RENDERS_DIR / "8b" / f"{tid}_{group}"
            s1_dst = g_root / "stage1"
            _copy_dir_clean(Path(s1["stage1_dir"]), s1_dst)

            valid_dir = str(s1_dst.resolve()) if s1["accepted"] else None
            valid_diag = str((s1_dst / "diag_4view.png").resolve()) if s1["accepted"] else None
            active_l = {1: s1["accepted_code"]} if s1["accepted"] else {}
            states[tid] = {
                "active_layers": active_l,
                "latest_valid_dir": valid_dir,
                "latest_valid_manifest": sanitize_neutral_manifest(s1["latest_valid_manifest"]) if s1["latest_valid_manifest"] else None,
                "latest_valid_diag_4view": valid_diag,
            }
            stage_logs[tid] = {
                1: {
                    "stage": 1,
                    "accepted": s1["accepted"],
                    "retried": s1["retried"],
                    "rolled_back": s1["rolled_back"],
                    "probe_score": s1["probe_score"],
                    "runnable": s1["runnable"],
                    "retry_error_text": s1["retry_error_text"],
                    "prompt_tokens_total": s1["prompt_tokens_total"],
                    "completion_tokens_total": s1["completion_tokens_total"],
                    "latency_s_total": s1["latency_s_total"],
                    "visual_check": "",
                    "image_used": None,
                    "image_sha256": None,
                    "render_dir": str(s1_dst.resolve()),
                }
            }

        for stage in (2, 3):
            reqs0: List[Tuple[str, List[Dict[str, Any]], bool]] = []
            img_meta_map: Dict[str, Tuple[Optional[str], Optional[str]]] = {}
            for t in pending:
                tid = str(t["task_id"])
                st = states[tid]
                if group == "B":
                    msgs = build_group_b_stage_messages(stage, str(t["brief"]), st["active_layers"], st["latest_valid_manifest"])
                    reqs0.append((tid, msgs, False))
                    img_meta_map[tid] = (None, None)
                else:
                    img_p = st["latest_valid_diag_4view"]
                    msgs = build_group_c_stage_messages(
                        stage, str(t["brief"]), st["active_layers"], st["latest_valid_manifest"], img_p, backend="hf"
                    )
                    reqs0.append((tid, msgs, img_p is not None))
                    img_meta_map[tid] = (img_p, sha256_file(Path(img_p)) if img_p and Path(img_p).is_file() else None)

            seed_off = (2000 if group == "B" else 4000) + stage * 200
            gen0 = run_local_8b_batch(
                reqs0,
                config=config,
                resolved=resolved,
                label=f"{group}_S{stage}_try0",
                text_batch_size=text_batch_size,
                vision_batch_size=vision_batch_size,
                max_new_tokens=DEFAULT_LAYER_MAX_TOKENS,
                base_seed=base_seed + seed_off,
            )

            codes0: Dict[str, str] = {}
            vchecks: Dict[str, str] = {}
            rjobs0: List[Tuple[str, Dict[int, str], str, int]] = []
            for t in pending:
                tid = str(t["task_id"])
                raw_txt = gen0[tid]["text"]
                vchecks[tid] = extract_visual_check(raw_txt) if group == "C" else ""
                c0 = extract_layer_js(raw_txt, stage=stage)
                codes0[tid] = c0
                cand_layers = dict(states[tid]["active_layers"])
                cand_layers[stage] = c0
                st_dir = RENDERS_DIR / "8b" / f"{tid}_{group}" / f"stage{stage}"
                rjobs0.append((tid, cand_layers, str(st_dir.resolve()), render_timeout_s))
            ren0 = run_layered_render_pool(rjobs0, max_workers=render_workers)

            failed = [t for t in pending if not is_runnable(ren0[str(t["task_id"])])]
            gen1: Dict[str, Dict[str, Any]] = {}
            codes1: Dict[str, str] = {}
            ren1: Dict[str, Dict[str, Any]] = {}
            if failed:
                print(f"[8B:Group {group} S{stage}] Pure-text retry for {len(failed)} failed tasks...", flush=True)
                reqs1 = []
                for t in failed:
                    tid = str(t["task_id"])
                    err_txt = build_concise_layer_error(ren0[tid], stage=stage)
                    msgs_r = build_layer_retry_messages(
                        stage, str(t["brief"]), codes0[tid], err_txt, states[tid]["active_layers"], states[tid]["latest_valid_manifest"]
                    )
                    reqs1.append((tid, msgs_r, False))
                gen1 = run_local_8b_batch(
                    reqs1,
                    config=config,
                    resolved=resolved,
                    label=f"{group}_S{stage}_retry",
                    text_batch_size=text_batch_size,
                    vision_batch_size=vision_batch_size,
                    max_new_tokens=DEFAULT_LAYER_MAX_TOKENS,
                    base_seed=base_seed + seed_off + 50,
                )
                rjobs1 = []
                for t in failed:
                    tid = str(t["task_id"])
                    c1 = extract_layer_js(gen1[tid]["text"], stage=stage)
                    codes1[tid] = c1
                    cand_layers = dict(states[tid]["active_layers"])
                    cand_layers[stage] = c1
                    st_dir = RENDERS_DIR / "8b" / f"{tid}_{group}" / f"stage{stage}"
                    rjobs1.append((tid, cand_layers, str(st_dir.resolve()), render_timeout_s))
                ren1 = run_layered_render_pool(rjobs1, max_workers=render_workers)

            for t in pending:
                tid = str(t["task_id"])
                g_root = RENDERS_DIR / "8b" / f"{tid}_{group}"
                st_dir = g_root / f"stage{stage}"
                prev_valid_dir = states[tid]["latest_valid_dir"]
                tr = decide_stage_transition(
                    stage=stage,
                    prev_active_layers=states[tid]["active_layers"],
                    prev_valid_dir=prev_valid_dir,
                    prev_valid_manifest=states[tid]["latest_valid_manifest"],
                    prev_valid_diag_4view=states[tid]["latest_valid_diag_4view"],
                    attempt0_code=codes0[tid],
                    attempt0_render=ren0[tid],
                    attempt1_code=codes1.get(tid),
                    attempt1_render=ren1.get(tid),
                    stage_dir=str(st_dir.resolve()),
                )
                _apply_stage_filesystem_commit(
                    stage=stage,
                    stage_dir=st_dir,
                    transition=tr,
                    prev_valid_dir=prev_valid_dir,
                    group_root_dir=g_root,
                )
                states[tid] = {
                    "active_layers": tr["active_layers"],
                    "latest_valid_dir": tr["latest_valid_dir"],
                    "latest_valid_manifest": tr["latest_valid_manifest"],
                    "latest_valid_diag_4view": tr["latest_valid_diag_4view"],
                }
                post_probe = load_json(st_dir / "probe_report.json")
                img_u, img_sha = img_meta_map[tid]
                pt_tot = int(gen0[tid]["prompt_tokens"]) + int((gen1.get(tid) or {}).get("prompt_tokens", 0))
                ct_tot = int(gen0[tid]["completion_tokens"]) + int((gen1.get(tid) or {}).get("completion_tokens", 0))
                lat_tot = round(float(gen0[tid]["latency_s"]) + float((gen1.get(tid) or {}).get("latency_s", 0.0)), 4)
                stage_logs[tid][stage] = {
                    "stage": stage,
                    "accepted": tr["accepted"],
                    "retried": tr["retried"],
                    "rolled_back": tr["rolled_back"],
                    "probe_score": float(post_probe.get("probe_score", 0.0)),
                    "runnable": is_runnable(post_probe),
                    "retry_error_text": tr["retry_error_text"],
                    "prompt_tokens_total": pt_tot,
                    "completion_tokens_total": ct_tot,
                    "latency_s_total": lat_tot,
                    "visual_check": vchecks[tid],
                    "image_used": img_u,
                    "image_sha256": img_sha,
                    "render_dir": str(st_dir.resolve()),
                }

        for t in pending:
            tid = str(t["task_id"])
            g_root = RENDERS_DIR / "8b" / f"{tid}_{group}"
            rec = _finalize_group_record(
                track="8b",
                group=group,
                model_id=MODEL_8B_ID,
                task=t,
                stage1_source_sha256=s1_map[tid]["stage1_source_sha256"],
                stage_logs=stage_logs[tid],
                state=states[tid],
                group_root_dir=g_root,
            )
            done_map[tid] = rec
            append_jsonl_locked(grp_jsonl, rec)
        write_jsonl_atomic(grp_jsonl, [done_map[str(t["task_id"])] for t in tasks])
        print(
            f"[8B:Group {group}] Complete: runnable={sum(1 for t in tasks if done_map[t['task_id']]['runnable'])}/{len(tasks)} "
            f"(orphan_chrome={check_orphan_sandbox_chrome()})",
            flush=True,
        )


def _api_batch_chat(
    client: SiliconFlowClient,
    items: Sequence[Tuple[str, List[Dict[str, Any]]]],
    *,
    model: str,
    phase: str,
    call_key_prefix: str,
    max_tokens: int,
    temperature: float = DEFAULT_TEMPERATURE,
    top_p: float = DEFAULT_TOP_P,
    workers: int = 3,
) -> Dict[str, Dict[str, Any]]:
    if not items:
        return {}
    out: Dict[str, Dict[str, Any]] = {}
    stop_event = threading.Event()
    fatal: List[BaseException] = []

    def _one(tid: str, msgs: List[Dict[str, Any]]) -> Tuple[str, Dict[str, Any]]:
        if stop_event.is_set():
            raise RuntimeError("Stopped due to fatal API error")
        res = client.chat_completion(
            model=model,
            messages=msgs,
            phase=phase,
            call_key=f"{call_key_prefix}_{tid}",
            temperature=temperature,
            top_p=top_p,
            max_tokens=max_tokens,
            enable_thinking=False,
        )
        return tid, {
            "text": str(res["content"] or ""),
            "prompt_tokens": int(res["prompt_tokens"]),
            "completion_tokens": int(res["completion_tokens"]),
            "latency_s": float(res["latency_s"]),
        }

    with ThreadPoolExecutor(max_workers=max(1, min(4, int(workers)))) as pool:
        futs = {pool.submit(_one, tid, msgs): tid for tid, msgs in items}
        for fut in as_completed(futs):
            try:
                tid, res = fut.result()
                out[tid] = res
            except (SiliconFlowAuthError, SiliconFlowBudgetExceededError, SiliconFlowCircuitBreakerError) as exc:
                stop_event.set()
                fatal.append(exc)
            except Exception as exc:
                tid = futs[fut]
                print(f"[API:ERR] {call_key_prefix}_{tid}: {exc}", flush=True)
                out[tid] = {"text": "", "prompt_tokens": 0, "completion_tokens": 0, "latency_s": 0.0, "error": str(exc)}
    if fatal:
        raise fatal[0]
    return out


def _create_harness_api_client(
    *,
    budget_limit_rmb: float,
    timeout_s: float = 360.0,
    max_workers: Optional[int] = None,
) -> SiliconFlowClient:
    """Instantiate SiliconFlowClient with extended read timeout & configurable concurrency.

    Never modifies src/api_client.py or configs/experiment_config.yaml; applies standard OpenAI
    SDK `.with_options(timeout=...)` on the instance so long 32B code completions (~10 tok/s) do
    not spuriously time out at 120s and waste retries, and raises the instance gate ceiling when
    requested (while retaining adaptive 429 down-throttling to min_workers=2).
    """
    client = SiliconFlowClient(
        config_path=PARENT_CONFIG_PATH,
        resolved_models_path=PARENT_RESOLVED_PATH,
        budget_limit_rmb=budget_limit_rmb,
    )
    client.request_timeout_s = float(timeout_s)
    if hasattr(client, "_client") and hasattr(client._client, "with_options"):
        client._client = client._client.with_options(timeout=float(timeout_s))
    if max_workers is not None and hasattr(client, "_gate"):
        mw = max(2, int(max_workers))
        with client._gate._cond:
            client._gate.max_workers = max(client._gate.max_workers, mw)
            client._gate._limit = min(client._gate.max_workers, mw)
            client._gate._cond.notify_all()
    return client


def run_track_32b(
    tasks: Sequence[Dict[str, Any]],
    *,
    api_workers: int = 6,
    render_workers: int = 8,
    render_timeout_s: int = 25,
    phase: str = "harness_32b_gen",
    max_incremental_rmb: float = DEFAULT_MAX_INCREMENTAL_RMB,
) -> None:
    """Execute Track 2 (32B SiliconFlow API) for Groups A, Shared Stage 1, B, and C."""
    budget = compute_harness_budget_limit(max_incremental_rmb=max_incremental_rmb)
    workers = max(2, min(8, int(api_workers)))
    client = _create_harness_api_client(
        budget_limit_rmb=budget["effective_budget_limit_rmb"],
        timeout_s=360.0,
        max_workers=workers,
    )

    # 1. Group A (Single-shot blind buildScene, max_new_tokens=3072)
    a_jsonl = TRACKS_DIR / "32b_A.jsonl"
    a_map = {str(r["task_id"]): r for r in read_jsonl(a_jsonl) if r.get("task_id")}
    pending_a = [t for t in tasks if str(t["task_id"]) not in a_map]
    if pending_a:
        print(
            f"\n[32B:Group A] Calling {MODEL_32B_ID} for {len(pending_a)} tasks "
            f"(workers={workers}, max_tokens={DEFAULT_GROUP_A_32B_MAX_TOKENS}, timeout=360s, "
            f"cum_cost=¥{client.cumulative_cost_rmb:.4f}/¥{client.budget_limit_rmb:.2f})...",
            flush=True,
        )
        res_a = _api_batch_chat(
            client,
            [(str(t["task_id"]), build_g0_messages(str(t["brief"]))) for t in pending_a],
            model=MODEL_32B_ID,
            phase=phase,
            call_key_prefix="32b_A",
            max_tokens=DEFAULT_GROUP_A_32B_MAX_TOKENS,
            workers=workers,
        )
        codes_a: Dict[str, str] = {}
        rjobs_a: List[Tuple[str, str, str, int]] = []
        for t in pending_a:
            tid = str(t["task_id"])
            c_js = extract_js_code(res_a[tid]["text"])
            codes_a[tid] = c_js
            fdir = RENDERS_DIR / "32b" / f"{tid}_A" / "final"
            rjobs_a.append((f"32b_{tid}_A", c_js, str(fdir.resolve()), render_timeout_s))
        probes_a = run_single_render_pool(rjobs_a, max_workers=render_workers)

        for t in pending_a:
            tid = str(t["task_id"])
            probe = probes_a[f"32b_{tid}_A"]
            fdir = RENDERS_DIR / "32b" / f"{tid}_A" / "final"
            pt = int(res_a[tid]["prompt_tokens"])
            ct = int(res_a[tid]["completion_tokens"])
            rec = {
                "track": "32b",
                "group": "A",
                "task_id": tid,
                "domain": str(t["domain"]),
                "title": str(t.get("title", "")),
                "model_id": MODEL_32B_ID,
                "code_js": codes_a[tid],
                "code_sha256": sha256_text(codes_a[tid]),
                "final_dir": str(fdir.resolve()),
                "probe_report": probe,
                "exec_ok": bool(probe.get("exec_ok", False)),
                "non_blank_ok": bool(probe.get("non_blank_ok", False)),
                "has_nan": bool(probe.get("has_nan", False)),
                "timed_out": bool(probe.get("timed_out", False)),
                "runnable": is_runnable(probe),
                "probe_score": float(probe.get("probe_score", 0.0)),
                "end_to_end_prompt_tokens": pt,
                "end_to_end_completion_tokens": ct,
                "end_to_end_total_tokens": pt + ct,
                "end_to_end_latency_s": float(res_a[tid]["latency_s"]),
                "retry_count": 0,
                "rollback_count": 0,
                "rollback_stages": [],
                "active_layers": [],
                "timestamp_utc": utc_now_iso(),
            }
            a_map[tid] = rec
            append_jsonl_locked(a_jsonl, rec)
        write_jsonl_atomic(a_jsonl, [a_map[str(t["task_id"])] for t in tasks])
        print(
            f"[32B:Group A] Complete: runnable={sum(1 for t in tasks if a_map[t['task_id']]['runnable'])}/{len(tasks)} | "
            f"cum_cost=¥{client.cumulative_cost_rmb:.4f}",
            flush=True,
        )
    else:
        print(f"[32B:Group A] All {len(tasks)} tasks already completed.", flush=True)

    # 2. Shared Stage 1 (`32b_shared_stage1.jsonl`)
    s1_jsonl = TRACKS_DIR / "32b_shared_stage1.jsonl"
    s1_map = {str(r["task_id"]): r for r in read_jsonl(s1_jsonl) if r.get("task_id")}
    pending_s1 = [t for t in tasks if str(t["task_id"]) not in s1_map]
    if pending_s1:
        print(f"\n[32B:Shared Stage 1] Generating Stage 1 for {len(pending_s1)} tasks...", flush=True)
        gen0 = _api_batch_chat(
            client,
            [(str(t["task_id"]), build_stage1_messages(str(t["brief"]))) for t in pending_s1],
            model=MODEL_32B_ID,
            phase=phase,
            call_key_prefix="32b_S1_try0",
            max_tokens=DEFAULT_LAYER_MAX_TOKENS,
            workers=workers,
        )
        codes0 = {str(t["task_id"]): extract_layer_js(gen0[str(t["task_id"])]["text"], stage=1) for t in pending_s1}
        ren0 = run_layered_render_pool(
            [(str(t["task_id"]), {1: codes0[str(t["task_id"])]}, str((RENDERS_DIR / "32b" / f"{t['task_id']}_shared_stage1").resolve()), render_timeout_s) for t in pending_s1],
            max_workers=render_workers,
        )
        failed_s1 = [t for t in pending_s1 if not is_runnable(ren0[str(t["task_id"])])]
        gen1: Dict[str, Dict[str, Any]] = {}
        codes1: Dict[str, str] = {}
        ren1: Dict[str, Dict[str, Any]] = {}
        if failed_s1:
            print(f"[32B:Shared Stage 1] Pure-text retry for {len(failed_s1)} failed Stage 1 tasks...", flush=True)
            gen1 = _api_batch_chat(
                client,
                [
                    (
                        str(t["task_id"]),
                        build_layer_retry_messages(1, str(t["brief"]), codes0[str(t["task_id"])], build_concise_layer_error(ren0[str(t["task_id"])], 1), {}, None),
                    )
                    for t in failed_s1
                ],
                model=MODEL_32B_ID,
                phase=phase,
                call_key_prefix="32b_S1_retry",
                max_tokens=DEFAULT_LAYER_MAX_TOKENS,
                workers=workers,
            )
            codes1 = {str(t["task_id"]): extract_layer_js(gen1[str(t["task_id"])]["text"], stage=1) for t in failed_s1}
            ren1 = run_layered_render_pool(
                [(str(t["task_id"]), {1: codes1[str(t["task_id"])]}, str((RENDERS_DIR / "32b" / f"{t['task_id']}_shared_stage1").resolve()), render_timeout_s) for t in failed_s1],
                max_workers=render_workers,
            )

        for t in pending_s1:
            tid = str(t["task_id"])
            s1_dir = RENDERS_DIR / "32b" / f"{tid}_shared_stage1"
            tr = decide_stage_transition(
                stage=1,
                prev_active_layers={},
                prev_valid_dir=None,
                prev_valid_manifest=None,
                prev_valid_diag_4view=None,
                attempt0_code=codes0[tid],
                attempt0_render=ren0[tid],
                attempt1_code=codes1.get(tid),
                attempt1_render=ren1.get(tid),
                stage_dir=str(s1_dir.resolve()),
            )
            eff_probe = (tr["effective_render"].get("probe_report") or tr["effective_render"]) if tr["accepted"] else {}
            pt_tot = int(gen0[tid]["prompt_tokens"]) + int((gen1.get(tid) or {}).get("prompt_tokens", 0))
            ct_tot = int(gen0[tid]["completion_tokens"]) + int((gen1.get(tid) or {}).get("completion_tokens", 0))
            lat_tot = round(float(gen0[tid]["latency_s"]) + float((gen1.get(tid) or {}).get("latency_s", 0.0)), 4)
            s1_rec = {
                "task_id": tid,
                "stage": 1,
                "accepted": tr["accepted"],
                "retried": tr["retried"],
                "rolled_back": tr["rolled_back"],
                "accepted_code": tr["accepted_code"] or "",
                "stage1_source_sha256": sha256_text(tr["accepted_code"] or codes1.get(tid, codes0[tid])),
                "stage1_dir": str(s1_dir.resolve()),
                "latest_valid_dir": tr["latest_valid_dir"],
                "latest_valid_manifest": tr["latest_valid_manifest"],
                "latest_valid_diag_4view": tr["latest_valid_diag_4view"],
                "probe_score": float(eff_probe.get("probe_score", 0.0)) if tr["accepted"] else 0.0,
                "runnable": bool(tr["accepted"]),
                "retry_error_text": tr["retry_error_text"],
                "prompt_tokens_total": pt_tot,
                "completion_tokens_total": ct_tot,
                "latency_s_total": lat_tot,
                "visual_check": "",
                "image_used": None,
                "image_sha256": None,
            }
            s1_map[tid] = s1_rec
            append_jsonl_locked(s1_jsonl, s1_rec)
        write_jsonl_atomic(s1_jsonl, [s1_map[str(t["task_id"])] for t in tasks])
        print(
            f"[32B:Shared Stage 1] Complete: runnable={sum(1 for t in tasks if s1_map[t['task_id']]['runnable'])}/{len(tasks)} | "
            f"cum_cost=¥{client.cumulative_cost_rmb:.4f}",
            flush=True,
        )
    else:
        print(f"[32B:Shared Stage 1] All {len(tasks)} Shared Stage 1 tasks cached.", flush=True)

    # 3. Group B (blind) & Group C (visual) Stage 2 -> Stage 3
    for group in ("B", "C"):
        grp_jsonl = TRACKS_DIR / f"32b_{group}.jsonl"
        done_map = {str(r["task_id"]): r for r in read_jsonl(grp_jsonl) if r.get("task_id")}
        pending = [t for t in tasks if str(t["task_id"]) not in done_map]
        if not pending:
            print(f"[32B:Group {group}] All {len(tasks)} tasks already completed.", flush=True)
            continue

        print(f"\n[32B:Group {group}] Running Stages 2 & 3 for {len(pending)} tasks...", flush=True)
        states: Dict[str, Dict[str, Any]] = {}
        stage_logs: Dict[str, Dict[int, Dict[str, Any]]] = {}
        for t in pending:
            tid = str(t["task_id"])
            s1 = s1_map[tid]
            g_root = RENDERS_DIR / "32b" / f"{tid}_{group}"
            s1_dst = g_root / "stage1"
            _copy_dir_clean(Path(s1["stage1_dir"]), s1_dst)
            states[tid] = {
                "active_layers": {1: s1["accepted_code"]} if s1["accepted"] else {},
                "latest_valid_dir": str(s1_dst.resolve()) if s1["accepted"] else None,
                "latest_valid_manifest": sanitize_neutral_manifest(s1["latest_valid_manifest"]) if s1["latest_valid_manifest"] else None,
                "latest_valid_diag_4view": str((s1_dst / "diag_4view.png").resolve()) if s1["accepted"] else None,
            }
            stage_logs[tid] = {
                1: {
                    "stage": 1,
                    "accepted": s1["accepted"],
                    "retried": s1["retried"],
                    "rolled_back": s1["rolled_back"],
                    "probe_score": s1["probe_score"],
                    "runnable": s1["runnable"],
                    "retry_error_text": s1["retry_error_text"],
                    "prompt_tokens_total": s1["prompt_tokens_total"],
                    "completion_tokens_total": s1["completion_tokens_total"],
                    "latency_s_total": s1["latency_s_total"],
                    "visual_check": "",
                    "image_used": None,
                    "image_sha256": None,
                    "render_dir": str(s1_dst.resolve()),
                }
            }

        for stage in (2, 3):
            reqs0: List[Tuple[str, List[Dict[str, Any]]]] = []
            img_meta_map: Dict[str, Tuple[Optional[str], Optional[str]]] = {}
            for t in pending:
                tid = str(t["task_id"])
                st = states[tid]
                if group == "B":
                    msgs = build_group_b_stage_messages(stage, str(t["brief"]), st["active_layers"], st["latest_valid_manifest"])
                    img_meta_map[tid] = (None, None)
                else:
                    img_p = st["latest_valid_diag_4view"]
                    msgs = build_group_c_stage_messages(
                        stage, str(t["brief"]), st["active_layers"], st["latest_valid_manifest"], img_p, backend="openai"
                    )
                    img_meta_map[tid] = (img_p, sha256_file(Path(img_p)) if img_p and Path(img_p).is_file() else None)
                reqs0.append((tid, msgs))

            gen0 = _api_batch_chat(
                client,
                reqs0,
                model=MODEL_32B_ID,
                phase=phase,
                call_key_prefix=f"32b_{group}_S{stage}_try0",
                max_tokens=DEFAULT_LAYER_MAX_TOKENS,
                workers=workers,
            )
            codes0: Dict[str, str] = {}
            vchecks: Dict[str, str] = {}
            rjobs0: List[Tuple[str, Dict[int, str], str, int]] = []
            for t in pending:
                tid = str(t["task_id"])
                raw_txt = gen0[tid]["text"]
                vchecks[tid] = extract_visual_check(raw_txt) if group == "C" else ""
                c0 = extract_layer_js(raw_txt, stage=stage)
                codes0[tid] = c0
                cand = dict(states[tid]["active_layers"])
                cand[stage] = c0
                st_dir = RENDERS_DIR / "32b" / f"{tid}_{group}" / f"stage{stage}"
                rjobs0.append((tid, cand, str(st_dir.resolve()), render_timeout_s))
            ren0 = run_layered_render_pool(rjobs0, max_workers=render_workers)

            failed = [t for t in pending if not is_runnable(ren0[str(t["task_id"])])]
            gen1: Dict[str, Dict[str, Any]] = {}
            codes1: Dict[str, str] = {}
            ren1: Dict[str, Dict[str, Any]] = {}
            if failed:
                print(f"[32B:Group {group} S{stage}] Pure-text retry for {len(failed)} failed tasks...", flush=True)
                gen1 = _api_batch_chat(
                    client,
                    [
                        (
                            str(t["task_id"]),
                            build_layer_retry_messages(
                                stage,
                                str(t["brief"]),
                                codes0[str(t["task_id"])],
                                build_concise_layer_error(ren0[str(t["task_id"])], stage),
                                states[str(t["task_id"])]["active_layers"],
                                states[str(t["task_id"])]["latest_valid_manifest"],
                            ),
                        )
                        for t in failed
                    ],
                    model=MODEL_32B_ID,
                    phase=phase,
                    call_key_prefix=f"32b_{group}_S{stage}_retry",
                    max_tokens=DEFAULT_LAYER_MAX_TOKENS,
                    workers=workers,
                )
                rjobs1 = []
                for t in failed:
                    tid = str(t["task_id"])
                    c1 = extract_layer_js(gen1[tid]["text"], stage=stage)
                    codes1[tid] = c1
                    cand = dict(states[tid]["active_layers"])
                    cand[stage] = c1
                    st_dir = RENDERS_DIR / "32b" / f"{tid}_{group}" / f"stage{stage}"
                    rjobs1.append((tid, cand, str(st_dir.resolve()), render_timeout_s))
                ren1 = run_layered_render_pool(rjobs1, max_workers=render_workers)

            for t in pending:
                tid = str(t["task_id"])
                g_root = RENDERS_DIR / "32b" / f"{tid}_{group}"
                st_dir = g_root / f"stage{stage}"
                prev_valid_dir = states[tid]["latest_valid_dir"]
                tr = decide_stage_transition(
                    stage=stage,
                    prev_active_layers=states[tid]["active_layers"],
                    prev_valid_dir=prev_valid_dir,
                    prev_valid_manifest=states[tid]["latest_valid_manifest"],
                    prev_valid_diag_4view=states[tid]["latest_valid_diag_4view"],
                    attempt0_code=codes0[tid],
                    attempt0_render=ren0[tid],
                    attempt1_code=codes1.get(tid),
                    attempt1_render=ren1.get(tid),
                    stage_dir=str(st_dir.resolve()),
                )
                _apply_stage_filesystem_commit(
                    stage=stage,
                    stage_dir=st_dir,
                    transition=tr,
                    prev_valid_dir=prev_valid_dir,
                    group_root_dir=g_root,
                )
                states[tid] = {
                    "active_layers": tr["active_layers"],
                    "latest_valid_dir": tr["latest_valid_dir"],
                    "latest_valid_manifest": tr["latest_valid_manifest"],
                    "latest_valid_diag_4view": tr["latest_valid_diag_4view"],
                }
                post_probe = load_json(st_dir / "probe_report.json")
                img_u, img_sha = img_meta_map[tid]
                pt_tot = int(gen0[tid]["prompt_tokens"]) + int((gen1.get(tid) or {}).get("prompt_tokens", 0))
                ct_tot = int(gen0[tid]["completion_tokens"]) + int((gen1.get(tid) or {}).get("completion_tokens", 0))
                lat_tot = round(float(gen0[tid]["latency_s"]) + float((gen1.get(tid) or {}).get("latency_s", 0.0)), 4)
                stage_logs[tid][stage] = {
                    "stage": stage,
                    "accepted": tr["accepted"],
                    "retried": tr["retried"],
                    "rolled_back": tr["rolled_back"],
                    "probe_score": float(post_probe.get("probe_score", 0.0)),
                    "runnable": is_runnable(post_probe),
                    "retry_error_text": tr["retry_error_text"],
                    "prompt_tokens_total": pt_tot,
                    "completion_tokens_total": ct_tot,
                    "latency_s_total": lat_tot,
                    "visual_check": vchecks[tid],
                    "image_used": img_u,
                    "image_sha256": img_sha,
                    "render_dir": str(st_dir.resolve()),
                }

        for t in pending:
            tid = str(t["task_id"])
            g_root = RENDERS_DIR / "32b" / f"{tid}_{group}"
            rec = _finalize_group_record(
                track="32b",
                group=group,
                model_id=MODEL_32B_ID,
                task=t,
                stage1_source_sha256=s1_map[tid]["stage1_source_sha256"],
                stage_logs=stage_logs[tid],
                state=states[tid],
                group_root_dir=g_root,
            )
            done_map[tid] = rec
            append_jsonl_locked(grp_jsonl, rec)
        write_jsonl_atomic(grp_jsonl, [done_map[str(t["task_id"])] for t in tasks])
        print(
            f"[32B:Group {group}] Complete: runnable={sum(1 for t in tasks if done_map[t['task_id']]['runnable'])}/{len(tasks)} | "
            f"cum_cost=¥{client.cumulative_cost_rmb:.4f} (orphan_chrome={check_orphan_sandbox_chrome()})",
            flush=True,
        )


# ---------------------------------------------------------------------------
# Gate H2 1-Task Real Payload Pilot (`--gate-h2-pilot`)
# ---------------------------------------------------------------------------

def run_gate_h2_pilot(task_id: str = "architecture_026", render_timeout_s: int = 25) -> int:
    """Execute 1 real 32B task (B vs C, Stage 1->2->3) and dump exact payloads for Gate H2 audit."""
    from harness_exp.sandbox_layered.render_layered import render_layered_scene

    tasks = select_18_harness_tasks()
    task = next((t for t in tasks if t["task_id"] == task_id), tasks[0])
    tid = str(task["task_id"])
    brief = str(task["brief"])

    budget = compute_harness_budget_limit()
    client = _create_harness_api_client(
        budget_limit_rmb=budget["effective_budget_limit_rmb"],
        timeout_s=300.0,
    )
    print(
        f"[GATE H2 PILOT] Starting task={tid} on {MODEL_32B_ID} "
        f"(timeout=300s, cum_cost=¥{client.cumulative_cost_rmb:.4f}/¥{client.budget_limit_rmb:.2f})...",
        flush=True,
    )
    pilot_root = HARNESS_OUTPUTS_DIR / "pilot_h2" / tid
    if pilot_root.exists():
        shutil.rmtree(pilot_root)
    pilot_root.mkdir(parents=True, exist_ok=True)

    # 1. Shared Stage 1
    msgs_s1 = build_stage1_messages(brief)
    res_s1 = client.chat_completion(
        model=MODEL_32B_ID, messages=msgs_s1, phase="harness_pilot", call_key=f"pilot_{tid}_S1_try0",
        temperature=DEFAULT_TEMPERATURE, top_p=DEFAULT_TOP_P, max_tokens=DEFAULT_LAYER_MAX_TOKENS, enable_thinking=False,
    )
    print(f"[GATE H2 PILOT] Shared S1 generated: {res_s1['completion_tokens']} tok in {res_s1['latency_s']:.1f}s", flush=True)
    c1 = extract_layer_js(res_s1["content"], stage=1)
    s1_dir = pilot_root / "shared_stage1"
    r1 = render_layered_scene({1: c1}, str(s1_dir.resolve()), task_id=f"pilot_{tid}_S1", timeout_s=render_timeout_s)
    print(f"[GATE H2 PILOT] Shared S1 rendered: runnable={is_runnable(r1)}, probe={r1.get('probe_score')}", flush=True)
    c1_retry, r1_retry = None, None
    if not is_runnable(r1):
        msgs_s1_r = build_layer_retry_messages(1, brief, c1, build_concise_layer_error(r1, 1), {}, None)
        res_s1_r = client.chat_completion(
            model=MODEL_32B_ID, messages=msgs_s1_r, phase="harness_pilot", call_key=f"pilot_{tid}_S1_retry",
            temperature=DEFAULT_TEMPERATURE, top_p=DEFAULT_TOP_P, max_tokens=DEFAULT_LAYER_MAX_TOKENS, enable_thinking=False,
        )
        c1_retry = extract_layer_js(res_s1_r["content"], stage=1)
        r1_retry = render_layered_scene({1: c1_retry}, str(s1_dir.resolve()), task_id=f"pilot_{tid}_S1r", timeout_s=render_timeout_s)
        print(f"[GATE H2 PILOT] Shared S1 retry rendered: runnable={is_runnable(r1_retry)}, probe={r1_retry.get('probe_score')}", flush=True)
    tr1 = decide_stage_transition(
        stage=1, prev_active_layers={}, prev_valid_dir=None, prev_valid_manifest=None, prev_valid_diag_4view=None,
        attempt0_code=c1, attempt0_render=r1, attempt1_code=c1_retry, attempt1_render=r1_retry, stage_dir=str(s1_dir.resolve()),
    )

    payload_log: Dict[str, Any] = {
        "timestamp_utc": utc_now_iso(),
        "task_id": tid,
        "model": MODEL_32B_ID,
        "shared_stage1": {
            "accepted": tr1["accepted"],
            "retried": tr1["retried"],
            "rolled_back": tr1["rolled_back"],
            "stage1_source_sha256": sha256_text(tr1["accepted_code"] or c1),
            "neutral_manifest": tr1["latest_valid_manifest"],
            "request_payload": redact_messages_for_audit(msgs_s1),
        },
        "groups": {},
        "isolation_assertions": {},
    }

    raw_stage2_msgs: Dict[str, List[Dict[str, Any]]] = {}

    for grp in ("B", "C"):
        g_root = pilot_root / f"group_{grp}"
        s1_dst = g_root / "stage1"
        _copy_dir_clean(s1_dir, s1_dst)
        st = {
            "active_layers": dict(tr1["active_layers"]),
            "latest_valid_dir": str(s1_dst.resolve()) if tr1["accepted"] else None,
            "latest_valid_manifest": sanitize_neutral_manifest(tr1["latest_valid_manifest"]) if tr1["latest_valid_manifest"] else None,
            "latest_valid_diag_4view": str((s1_dst / "diag_4view.png").resolve()) if tr1["accepted"] else None,
        }
        grp_stages: Dict[str, Any] = {}
        for stage in (2, 3):
            img_p = st["latest_valid_diag_4view"] if grp == "C" else None
            if grp == "B":
                msgs = build_group_b_stage_messages(stage, brief, st["active_layers"], st["latest_valid_manifest"])
            else:
                msgs = build_group_c_stage_messages(stage, brief, st["active_layers"], st["latest_valid_manifest"], img_p, backend="openai")
            if stage == 2:
                raw_stage2_msgs[grp] = msgs

            # Check forbidden terms in non-brief/non-code prompt text & manifest
            full_t, imgs_found = extract_text_and_images_from_messages(msgs)
            stripped_t = full_t.replace(brief.strip(), "")
            for pc in st["active_layers"].values():
                stripped_t = stripped_t.replace(pc.strip(), "")
            forb_hits = find_forbidden_terms(stripped_t)
            assert not forb_hits, f"Gate H2 FAIL: Group {grp} S{stage} forbidden terms: {forb_hits}"
            if grp == "B":
                assert len(imgs_found) == 0
            else:
                assert len(imgs_found) == (1 if img_p else 0)

            res0 = client.chat_completion(
                model=MODEL_32B_ID, messages=msgs, phase="harness_pilot", call_key=f"pilot_{tid}_{grp}_S{stage}_try0",
                temperature=DEFAULT_TEMPERATURE, top_p=DEFAULT_TOP_P, max_tokens=DEFAULT_LAYER_MAX_TOKENS, enable_thinking=False,
            )
            print(f"[GATE H2 PILOT] Group {grp} S{stage} generated: {res0['completion_tokens']} tok in {res0['latency_s']:.1f}s (imgs={len(imgs_found)})", flush=True)
            c0 = extract_layer_js(res0["content"], stage=stage)
            vchk = extract_visual_check(res0["content"]) if grp == "C" else ""
            st_dir = g_root / f"stage{stage}"
            r0 = render_layered_scene({**st["active_layers"], stage: c0}, str(st_dir.resolve()), task_id=f"pilot_{tid}_{grp}_S{stage}", timeout_s=render_timeout_s)
            print(f"[GATE H2 PILOT] Group {grp} S{stage} rendered: runnable={is_runnable(r0)}, probe={r0.get('probe_score')}", flush=True)
            c_ret, r_ret, retry_payload = None, None, None
            if not is_runnable(r0):
                msgs_r = build_layer_retry_messages(stage, brief, c0, build_concise_layer_error(r0, stage), st["active_layers"], st["latest_valid_manifest"])
                retry_payload = redact_messages_for_audit(msgs_r)
                res_r = client.chat_completion(
                    model=MODEL_32B_ID, messages=msgs_r, phase="harness_pilot", call_key=f"pilot_{tid}_{grp}_S{stage}_retry",
                    temperature=DEFAULT_TEMPERATURE, top_p=DEFAULT_TOP_P, max_tokens=DEFAULT_LAYER_MAX_TOKENS, enable_thinking=False,
                )
                c_ret = extract_layer_js(res_r["content"], stage=stage)
                r_ret = render_layered_scene({**st["active_layers"], stage: c_ret}, str(st_dir.resolve()), task_id=f"pilot_{tid}_{grp}_S{stage}r", timeout_s=render_timeout_s)
                print(f"[GATE H2 PILOT] Group {grp} S{stage} retry rendered: runnable={is_runnable(r_ret)}, probe={r_ret.get('probe_score')}", flush=True)

            prev_vdir = st["latest_valid_dir"]
            tr = decide_stage_transition(
                stage=stage, prev_active_layers=st["active_layers"], prev_valid_dir=prev_vdir,
                prev_valid_manifest=st["latest_valid_manifest"], prev_valid_diag_4view=st["latest_valid_diag_4view"],
                attempt0_code=c0, attempt0_render=r0, attempt1_code=c_ret, attempt1_render=r_ret, stage_dir=str(st_dir.resolve()),
            )
            _apply_stage_filesystem_commit(stage=stage, stage_dir=st_dir, transition=tr, prev_valid_dir=prev_vdir, group_root_dir=g_root)
            st = {
                "active_layers": tr["active_layers"],
                "latest_valid_dir": tr["latest_valid_dir"],
                "latest_valid_manifest": tr["latest_valid_manifest"],
                "latest_valid_diag_4view": tr["latest_valid_diag_4view"],
            }
            post_p = load_json(st_dir / "probe_report.json")
            grp_stages[f"stage{stage}"] = {
                "accepted": tr["accepted"],
                "retried": tr["retried"],
                "rolled_back": tr["rolled_back"],
                "probe_score_offline_only": float(post_p.get("probe_score", 0.0)),
                "image_count_sent": len(imgs_found),
                "forbidden_heuristic_hits": forb_hits,
                "visual_check_output": vchk,
                "request_payload": redact_messages_for_audit(msgs, Path(img_p) if img_p else None),
                "retry_request_payload": retry_payload,
            }
        payload_log["groups"][grp] = grp_stages

    # Verify Stage 2 B vs C exact variable isolation from the shared Stage 1
    payload_log["isolation_assertions"]["stage2_B_vs_C"] = assert_group_b_vs_c_isolation(
        2, brief, tr1["active_layers"], tr1["latest_valid_manifest"],
        raw_stage2_msgs["B"], raw_stage2_msgs["C"], expect_c_image=bool(tr1["accepted"]),
    )
    payload_log["pilot_budget_status"] = compute_harness_budget_limit()
    write_json_atomic(GATE_H2_AUDIT_PATH, payload_log)
    print(f"[GATE H2 PILOT] Saved exact payload audit -> {GATE_H2_AUDIT_PATH}", flush=True)
    print(json.dumps({
        "gate_h2_pilot_ok": True,
        "task_id": tid,
        "stage1_accepted": tr1["accepted"],
        "stage2_B_vs_C_isolation": payload_log["isolation_assertions"]["stage2_B_vs_C"],
        "cumulative_cost_rmb": payload_log["pilot_budget_status"]["cumulative_total_rmb"],
        "harness_incremental_rmb": payload_log["pilot_budget_status"]["harness_incremental_rmb"],
    }, indent=2, ensure_ascii=False))
    return 0


# ---------------------------------------------------------------------------
# Cross-Family Bidirectional Judge Stage (DeepSeek-V4.1-Flash, 216 Calls)
# ---------------------------------------------------------------------------

def run_judge_stage(
    tasks: Sequence[Dict[str, Any]],
    *,
    judge_workers: int = 3,
    max_incremental_rmb: float = DEFAULT_MAX_INCREMENTAL_RMB,
) -> Dict[Tuple[str, str, str, str], Dict[str, Any]]:
    """Run 216 bidirectional judge calls on cross-family DeepSeek-V4.1-Flash."""
    judge_map: Dict[Tuple[str, str, str, str], Dict[str, Any]] = {}
    for row in read_jsonl(JUDGE_OUTPUT_PATH):
        k = (str(row.get("track", "")), str(row.get("pair_name", "")), str(row.get("task_id", "")), str(row.get("order", "")))
        if all(k):
            judge_map[k] = row

    # Load all track group records
    track_data: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    for trk in TRACKS:
        for grp in GROUPS:
            p = TRACKS_DIR / f"{trk}_{grp}.jsonl"
            for r in read_jsonl(p):
                if r.get("task_id"):
                    track_data[(trk, grp, str(r["task_id"]))] = r

    pending: List[Tuple[str, str, str, str, Dict[str, Any], str]] = []
    for trk in TRACKS:
        for pair_name, lg, rg in JUDGE_PAIRS:
            for t in tasks:
                tid = str(t["task_id"])
                for order in ("AB", "BA"):
                    ex = judge_map.get((trk, pair_name, tid, order))
                    if ex and ex.get("winner_mapped") in {"left", "right", "TIE"}:
                        continue
                    pending.append((trk, pair_name, lg, rg, t, order))

    if not pending:
        print(f"[JUDGE] All {len(TRACKS) * len(JUDGE_PAIRS) * len(tasks) * 2} judgments already cached.", flush=True)
        return judge_map

    # Pre-verify all final PNGs exist
    for trk, pair_name, lg, rg, t, _o in pending:
        tid = str(t["task_id"])
        for grp in (lg, rg):
            rec = track_data.get((trk, grp, tid))
            if rec is None:
                raise RuntimeError(f"Missing track record ({trk}, {grp}, {tid}) required for judge!")
            fdir = Path(str(rec["final_dir"]))
            for fn in ("clean_hero.png", "diag_4view.png"):
                if not (fdir / fn).is_file():
                    raise FileNotFoundError(f"Missing final image {fdir / fn} for judge!")

    budget = compute_harness_budget_limit(max_incremental_rmb=max_incremental_rmb)
    client = _create_harness_api_client(
        budget_limit_rmb=budget["effective_budget_limit_rmb"],
        timeout_s=180.0,
    )
    workers = max(2, min(4, int(judge_workers)))
    print(
        f"[JUDGE] Running {len(pending)} cross-family calls on {JUDGE_MODEL_ID} "
        f"(workers={workers}, cum_cost=¥{client.cumulative_cost_rmb:.4f}/¥{client.budget_limit_rmb:.2f})...",
        flush=True,
    )

    write_lock = threading.Lock()
    stop_event = threading.Event()
    fatal: List[BaseException] = []

    def _one(item: Tuple[str, str, str, str, Dict[str, Any], str]) -> Dict[str, Any]:
        trk, pair_name, lg, rg, t, order = item
        tid = str(t["task_id"])
        if stop_event.is_set():
            raise RuntimeError("Judge stopped due to earlier fatal error")

        ldir = Path(str(track_data[(trk, lg, tid)]["final_dir"]))
        rdir = Path(str(track_data[(trk, rg, tid)]["final_dir"]))
        if order == "AB":
            imgs = [ldir / "clean_hero.png", ldir / "diag_4view.png", rdir / "clean_hero.png", rdir / "diag_4view.png"]
        else:
            imgs = [rdir / "clean_hero.png", rdir / "diag_4view.png", ldir / "clean_hero.png", ldir / "diag_4view.png"]

        messages = [
            {"role": "system", "content": SYSTEM_HARNESS_JUDGE},
            {"role": "user", "content": build_multimodal_user_content(build_harness_judge_prompt(str(t["brief"])), image_paths=imgs)},
        ]
        call_key = f"harness_judge_{trk}_{pair_name}_{tid}_{order}"
        res = client.chat_completion(
            model=JUDGE_MODEL_ID,
            messages=messages,
            phase="harness_judge",
            call_key=call_key,
            temperature=0.0,
            max_tokens=512,
            enable_thinking=False,
        )
        w_raw, reason = parse_judge_json(res["content"])
        pt, ct, lat, raw_c = int(res["prompt_tokens"]), int(res["completion_tokens"]), float(res["latency_s"]), str(res["content"])

        if w_raw == "INVALID":
            res2 = client.chat_completion(
                model=JUDGE_MODEL_ID,
                messages=messages + [
                    {"role": "assistant", "content": raw_c or "(empty)"},
                    {"role": "user", "content": 'Return ONLY valid raw JSON with keys "winner" ("A"|"B"|"TIE") and "reason".'},
                ],
                phase="harness_judge",
                call_key=f"{call_key}_jsonretry",
                temperature=0.0,
                max_tokens=256,
                enable_thinking=False,
            )
            w_raw, reason = parse_judge_json(res2["content"])
            pt += int(res2["prompt_tokens"])
            ct += int(res2["completion_tokens"])
            lat += float(res2["latency_s"])
            raw_c = str(res2["content"])

        rec = {
            "track": trk,
            "pair_name": pair_name,
            "task_id": tid,
            "domain": str(t["domain"]),
            "order": order,
            "model": JUDGE_MODEL_ID,
            "left_group": lg,
            "right_group": rg,
            "winner_raw": w_raw,
            "winner_mapped": map_judge_winner(w_raw, order),
            "reason": reason,
            "raw_content": raw_c,
            "prompt_tokens": pt,
            "completion_tokens": ct,
            "latency_s": round(lat, 4),
            "timestamp_utc": utc_now_iso(),
        }
        append_jsonl_locked(JUDGE_OUTPUT_PATH, rec, lock=write_lock)
        return rec

    completed = 0
    t0 = time.monotonic()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {pool.submit(_one, it): it for it in pending}
        for fut in as_completed(futs):
            it = futs[fut]
            try:
                rec = fut.result()
                judge_map[(rec["track"], rec["pair_name"], rec["task_id"], rec["order"])] = rec
                completed += 1
                if completed % 20 == 0 or completed == len(pending):
                    print(
                        f"[JUDGE] {completed}/{len(pending)} done | "
                        f"last={rec['track']}/{rec['pair_name']}/{rec['task_id']}/{rec['order']}->{rec['winner_mapped']} | "
                        f"cum_cost=¥{client.cumulative_cost_rmb:.4f}",
                        flush=True,
                    )
            except (SiliconFlowAuthError, SiliconFlowBudgetExceededError, SiliconFlowCircuitBreakerError) as exc:
                stop_event.set()
                fatal.append(exc)
            except Exception as exc:
                trk, pair_name, lg, rg, t, order = it
                tid = str(t["task_id"])
                print(f"[JUDGE:ERR] {trk}/{pair_name}/{tid}/{order}: {exc}", flush=True)
                err_rec = {
                    "track": trk, "pair_name": pair_name, "task_id": tid, "domain": str(t["domain"]),
                    "order": order, "model": JUDGE_MODEL_ID, "left_group": lg, "right_group": rg,
                    "winner_raw": "INVALID", "winner_mapped": "INVALID", "reason": f"api_error: {str(exc)[:300]}",
                    "raw_content": "", "prompt_tokens": 0, "completion_tokens": 0, "latency_s": 0.0,
                    "timestamp_utc": utc_now_iso(),
                }
                append_jsonl_locked(JUDGE_OUTPUT_PATH, err_rec, lock=write_lock)
                judge_map[(trk, pair_name, tid, order)] = err_rec

    if fatal:
        raise fatal[0]

    ordered: List[Dict[str, Any]] = []
    for trk in TRACKS:
        for pair_name, _, _ in JUDGE_PAIRS:
            for t in tasks:
                for order in ("AB", "BA"):
                    r = judge_map.get((trk, pair_name, str(t["task_id"]), order))
                    if r is not None:
                        ordered.append(r)
    write_jsonl_atomic(JUDGE_OUTPUT_PATH, ordered)
    print(f"[JUDGE] Completed {completed} calls in {time.monotonic() - t0:.1f}s | cum_cost=¥{client.cumulative_cost_rmb:.4f}", flush=True)
    return judge_map


# ---------------------------------------------------------------------------
# Statistical Aggregation Engine (`harness_summary.json`)
# ---------------------------------------------------------------------------

def _safe_mean(vals: Sequence[float]) -> Optional[float]:
    return round(float(sum(vals) / len(vals)), 2) if vals else None


def _safe_std(vals: Sequence[float]) -> Optional[float]:
    if not vals:
        return None
    return 0.0 if len(vals) == 1 else round(float(statistics.stdev(vals)), 2)


def _safe_median(vals: Sequence[float]) -> Optional[float]:
    return round(float(statistics.median(vals)), 2) if vals else None


def aggregate_pair_judgments(
    pair_name: str,
    left_group: str,
    right_group: str,
    task_ids: Sequence[str],
    per_task_verdicts: Mapping[str, Mapping[str, Any]],
) -> Dict[str, Any]:
    """Aggregate bidirectional judge verdicts retaining Swap-Disagree in denominator N."""
    total_n = len(task_ids)
    lw = rw = ti = sd = inv = 0
    raw_a = raw_b = raw_t = 0
    for tid in task_ids:
        entry = per_task_verdicts.get(tid) or {}
        v = entry.get("verdict", "invalid")
        if v == "left_win":
            lw += 1
        elif v == "right_win":
            rw += 1
        elif v == "tie":
            ti += 1
        elif v == "swap_disagree":
            sd += 1
        else:
            inv += 1
        for k in ("ab_winner_raw", "ba_winner_raw"):
            r = entry.get(k)
            if r == "A":
                raw_a += 1
            elif r == "B":
                raw_b += 1
            elif r == "TIE":
                raw_t += 1

    assert lw + rw + ti + sd + inv == total_n
    dec_n = lw + rw
    val_n = total_n - inv
    if dec_n > 0:
        p_val = float(scipy_stats.binomtest(lw, dec_n, 0.5, alternative="two-sided").pvalue)
        dec_wr: Optional[float] = round(lw / dec_n, 4)
    else:
        p_val = 1.0
        dec_wr = None
    sig_dir = (
        ("left" if lw > rw else ("right" if rw > lw else "none"))
        if (dec_n > 0 and p_val < 0.05)
        else "none"
    )
    return {
        "pair_name": pair_name,
        "left_group": left_group,
        "right_group": right_group,
        "total_n": total_n,
        "left_wins": lw,
        "right_wins": rw,
        "ties": ti,
        "swap_disagree": sd,
        "invalid": inv,
        "decisive_n": dec_n,
        "consistent_win_rate": round(lw / total_n, 4) if total_n > 0 else 0.0,
        "consistent_loss_rate": round(rw / total_n, 4) if total_n > 0 else 0.0,
        "tie_rate": round(ti / total_n, 4) if total_n > 0 else 0.0,
        "swap_disagree_rate": round(sd / total_n, 4) if total_n > 0 else 0.0,
        "order_consistency_rate": round((lw + rw + ti) / val_n, 4) if val_n > 0 else None,
        "decisive_win_rate": dec_wr,
        "p_value": round(p_val, 6),
        "statistically_significant_05": bool(sig_dir == "left"),
        "significant_direction": sig_dir,
        "position_bias": {
            "raw_a_picks": raw_a,
            "raw_b_picks": raw_b,
            "raw_tie_picks": raw_t,
            "a_pick_share_of_decisive": round(raw_a / (raw_a + raw_b), 4) if (raw_a + raw_b) > 0 else None,
        },
    }


def build_harness_summary(
    tasks: Sequence[Dict[str, Any]],
    track_records: Mapping[Tuple[str, str, str], Dict[str, Any]],
    judge_map: Mapping[Tuple[str, str, str, str], Dict[str, Any]],
    *,
    budget_info: Optional[Dict[str, Any]] = None,
    active_tracks: Sequence[str] = TRACKS,
) -> Dict[str, Any]:
    """Compute complete structured harness_summary.json across 8B and 32B tracks."""
    task_ids = [str(t["task_id"]) for t in tasks]
    task_by_id = {str(t["task_id"]): t for t in tasks}
    n_tasks = len(task_ids)

    tracks_out: Dict[str, Any] = {}
    for trk in active_tracks:
        # 1. Shared Stage 1 & Group B isolation check
        s1_matches = 0
        b_zero_img = 0
        integrity_issues: List[str] = []
        for tid in task_ids:
            rb = track_records.get((trk, "B", tid))
            rc = track_records.get((trk, "C", tid))
            if rb and rc:
                if rb.get("stage1_source_sha256") and rb.get("stage1_source_sha256") == rc.get("stage1_source_sha256"):
                    s1_matches += 1
                else:
                    integrity_issues.append(f"{trk}/{tid}: stage1_source_sha256 mismatch")
                b_imgs = [((rb.get("stages") or {}).get(str(s)) or {}).get("image_used") for s in (1, 2, 3)]
                if all(x is None for x in b_imgs):
                    b_zero_img += 1
                else:
                    integrity_issues.append(f"{trk}/{tid}: Group B non-null image_used")
            else:
                integrity_issues.append(f"{trk}/{tid}: missing B or C record")

        # 2. Pairwise Bidirectional Verdicts
        pair_task_verdicts: Dict[str, Dict[str, Dict[str, Any]]] = {}
        pair_summaries: Dict[str, Dict[str, Any]] = {}
        for pname, lg, rg in JUDGE_PAIRS:
            ptv: Dict[str, Dict[str, Any]] = {}
            for tid in task_ids:
                ab = judge_map.get((trk, pname, tid, "AB")) or {}
                ba = judge_map.get((trk, pname, tid, "BA")) or {}
                ab_m = str(ab.get("winner_mapped", "INVALID"))
                ba_m = str(ba.get("winner_mapped", "INVALID"))
                ptv[tid] = {
                    "verdict": resolve_bidirectional_verdict(ab_m, ba_m),
                    "ab_winner_raw": ab.get("winner_raw", "INVALID"),
                    "ab_winner_mapped": ab_m,
                    "ab_reason": ab.get("reason", ""),
                    "ba_winner_raw": ba.get("winner_raw", "INVALID"),
                    "ba_winner_mapped": ba_m,
                    "ba_reason": ba.get("reason", ""),
                }
            pair_task_verdicts[pname] = ptv
            pair_summaries[pname] = aggregate_pair_judgments(pname, lg, rg, task_ids, ptv)

        # 3. Group Metrics (A, B, C)
        group_metrics: Dict[str, Any] = {}
        for grp in GROUPS:
            ex_n = nb_n = run_n = nan_n = to_n = 0
            scores_all: List[float] = []
            scores_run: List[float] = []
            bd_all: Dict[str, List[float]] = {d: [] for d in SCORE_DIMENSIONS}
            bd_run: Dict[str, List[float]] = {d: [] for d in SCORE_DIMENSIONS}
            stage_scores: Dict[str, List[float]] = {"1": [], "2": [], "3": []}
            stage_run_counts: Dict[str, int] = {"1": 0, "2": 0, "3": 0}
            retry_layers = 0
            rollback_layers = 0
            tasks_retried = 0
            tasks_rolled_back = 0
            rb_by_stage: Counter[str] = Counter()
            e2e_pt: List[int] = []
            e2e_ct: List[int] = []
            e2e_tt: List[int] = []
            e2e_lat: List[float] = []
            dom_buckets: Dict[str, List[str]] = defaultdict(list)

            for tid in task_ids:
                dom_buckets[str(task_by_id[tid]["domain"])].append(tid)
                rec = track_records.get((trk, grp, tid)) or {}
                probe = rec.get("probe_report") or {}
                ex = bool(probe.get("exec_ok", False))
                nb = bool(probe.get("non_blank_ok", False))
                hn = bool(probe.get("has_nan", False))
                to = bool(probe.get("timed_out", False))
                run_ok = is_runnable(probe)

                ex_n += int(ex)
                nb_n += int(nb)
                run_n += int(run_ok)
                nan_n += int(hn)
                to_n += int(to)

                sc = float(probe.get("probe_score", 0.0))
                scores_all.append(sc)
                if run_ok:
                    scores_run.append(sc)

                bd = probe.get("score_breakdown") or {}
                for d in SCORE_DIMENSIONS:
                    v = float(bd.get(d, 0.0))
                    bd_all[d].append(v)
                    if run_ok:
                        bd_run[d].append(v)

                rc_cnt = int(rec.get("retry_count", 0))
                rb_cnt = int(rec.get("rollback_count", 0))
                retry_layers += rc_cnt
                rollback_layers += rb_cnt
                if rc_cnt > 0:
                    tasks_retried += 1
                if rb_cnt > 0:
                    tasks_rolled_back += 1
                for st_s in (rec.get("rollback_stages") or []):
                    rb_by_stage[str(st_s)] += 1

                if grp in ("B", "C"):
                    st_dict = rec.get("stages") or {}
                    for sk in ("1", "2", "3"):
                        si = st_dict.get(sk) or {}
                        stage_scores[sk].append(float(si.get("probe_score", 0.0)))
                        if si.get("runnable"):
                            stage_run_counts[sk] += 1

                e2e_pt.append(int(rec.get("end_to_end_prompt_tokens", 0)))
                e2e_ct.append(int(rec.get("end_to_end_completion_tokens", 0)))
                e2e_tt.append(int(rec.get("end_to_end_total_tokens", 0)))
                e2e_lat.append(float(rec.get("end_to_end_latency_s", 0.0)))

            total_layers = n_tasks * 3 if grp in ("B", "C") else n_tasks
            per_domain: Dict[str, Any] = {}
            for dom in DOMAINS:
                dtids = dom_buckets.get(dom) or []
                if not dtids:
                    continue
                d_run = [tid for tid in dtids if is_runnable((track_records.get((trk, grp, tid)) or {}).get("probe_report"))]
                d_sc_all = [float(((track_records.get((trk, grp, tid)) or {}).get("probe_report") or {}).get("probe_score", 0.0)) for tid in dtids]
                d_sc_run = [float(((track_records.get((trk, grp, tid)) or {}).get("probe_report") or {}).get("probe_score", 0.0)) for tid in d_run]
                per_domain[dom] = {
                    "n": len(dtids),
                    "runnable_count": len(d_run),
                    "runnable_rate": round(len(d_run) / len(dtids), 4),
                    "probe_score_mean_all": _safe_mean(d_sc_all),
                    "probe_score_mean_runnable": _safe_mean(d_sc_run),
                }

            group_metrics[grp] = {
                "group": grp,
                "n_tasks": n_tasks,
                "exec_ok_count": ex_n,
                "exec_at_1": round(ex_n / n_tasks, 4) if n_tasks else 0.0,
                "non_blank_ok_count": nb_n,
                "non_blank_at_1": round(nb_n / n_tasks, 4) if n_tasks else 0.0,
                "runnable_count": run_n,
                "runnable_at_1": round(run_n / n_tasks, 4) if n_tasks else 0.0,
                "has_nan_count": nan_n,
                "timed_out_count": to_n,
                "probe_score_mean_all": _safe_mean(scores_all),
                "probe_score_std_all": _safe_std(scores_all),
                "probe_score_median_all": _safe_median(scores_all),
                "probe_score_mean_runnable": _safe_mean(scores_run),
                "score_breakdown_mean_all": {d: _safe_mean(bd_all[d]) for d in SCORE_DIMENSIONS},
                "score_breakdown_mean_runnable": {d: _safe_mean(bd_run[d]) for d in SCORE_DIMENSIONS},
                "stage_progression": (
                    {
                        f"stage{sk}": {
                            "probe_score_mean_all": _safe_mean(stage_scores[sk]),
                            "runnable_count": stage_run_counts[sk],
                            "runnable_rate": round(stage_run_counts[sk] / n_tasks, 4) if n_tasks else 0.0,
                        }
                        for sk in ("1", "2", "3")
                    }
                    if grp in ("B", "C")
                    else None
                ),
                "retry_stats": {
                    "retry_layer_count": retry_layers,
                    "total_layers": total_layers,
                    "retry_layer_rate": round(retry_layers / total_layers, 4) if total_layers else 0.0,
                    "tasks_with_retry": tasks_retried,
                },
                "rollback_stats": {
                    "rollback_layer_count": rollback_layers,
                    "total_layers": total_layers,
                    "rollback_layer_rate": round(rollback_layers / total_layers, 4) if total_layers else 0.0,
                    "tasks_with_rollback": tasks_rolled_back,
                    "tasks_with_rollback_rate": round(tasks_rolled_back / n_tasks, 4) if n_tasks else 0.0,
                    "by_stage": {sk: int(rb_by_stage.get(sk, 0)) for sk in ("1", "2", "3")},
                },
                "token_budget": {
                    "end_to_end_prompt_tokens_mean": _safe_mean([float(x) for x in e2e_pt]),
                    "end_to_end_completion_tokens_mean": _safe_mean([float(x) for x in e2e_ct]),
                    "end_to_end_total_tokens_mean": _safe_mean([float(x) for x in e2e_tt]),
                    "end_to_end_latency_s_mean": _safe_mean(e2e_lat),
                },
                "per_domain": per_domain,
            }

        # 4. Per-Task Table
        per_task_rows: List[Dict[str, Any]] = []
        for tid in task_ids:
            t = task_by_id[tid]
            ge: Dict[str, Any] = {}
            for grp in GROUPS:
                rec = track_records.get((trk, grp, tid)) or {}
                probe = rec.get("probe_report") or {}
                ge[grp] = {
                    "exec_ok": bool(probe.get("exec_ok", False)),
                    "non_blank_ok": bool(probe.get("non_blank_ok", False)),
                    "runnable": is_runnable(probe),
                    "probe_score": round(float(probe.get("probe_score", 0.0)), 2),
                    "score_breakdown": probe.get("score_breakdown") or {d: 0.0 for d in SCORE_DIMENSIONS},
                    "mesh_count": int(probe.get("mesh_count", 0)),
                    "ui_controls_count": int(probe.get("ui_controls_count", 0)),
                    "ui_controls_responsive": int(probe.get("ui_controls_responsive", 0)),
                    "retry_count": int(rec.get("retry_count", 0)),
                    "rollback_count": int(rec.get("rollback_count", 0)),
                    "rollback_stages": list(rec.get("rollback_stages") or []),
                    "active_layers": list(rec.get("active_layers") or []),
                    "end_to_end_total_tokens": int(rec.get("end_to_end_total_tokens", 0)),
                    "end_to_end_latency_s": float(rec.get("end_to_end_latency_s", 0.0)),
                    "final_dir": str(rec.get("final_dir") or ""),
                    "stages": rec.get("stages") or {},
                }
            sa = ge["A"]["probe_score"]
            sb = ge["B"]["probe_score"]
            sc = ge["C"]["probe_score"]
            c_s1 = float(((ge["C"]["stages"].get("1")) or {}).get("probe_score", 0.0))
            per_task_rows.append({
                "task_id": tid,
                "domain": str(t["domain"]),
                "title": str(t.get("title", "")),
                "brief": str(t.get("brief", "")),
                "groups": ge,
                "deltas": {
                    "c_minus_a": round(sc - sa, 2),
                    "c_minus_b": round(sc - sb, 2),
                    "b_minus_a": round(sb - sa, 2),
                    "c_growth_s3_minus_s1": round(sc - c_s1, 2),
                },
                "judge_verdicts": {pname: pair_task_verdicts[pname][tid] for pname, _, _ in JUDGE_PAIRS},
            })

        tracks_out[trk] = {
            "track": trk,
            "model_id": MODEL_8B_ID if trk == "8b" else MODEL_32B_ID,
            "n_tasks": n_tasks,
            "pairing_integrity": {
                "stage1_sha256_matched": s1_matches,
                "group_b_zero_image_verified": b_zero_img,
                "all_verified": len(integrity_issues) == 0,
                "issues": integrity_issues[:20],
            },
            "group_metrics": group_metrics,
            "pairwise_judgments": pair_summaries,
            "per_task_results": per_task_rows,
        }

    return {
        "timestamp_utc": utc_now_iso(),
        "experiment": "zero_training_layered_visual_harness_3group",
        "n_tasks_per_track": n_tasks,
        "selected_task_ids": task_ids,
        "judge_model": JUDGE_MODEL_ID,
        "token_budgets": {
            "8b_group_a_max_tokens": DEFAULT_GROUP_A_8B_MAX_TOKENS,
            "8b_group_a_source": "reused_readonly_prior_G0",
            "32b_group_a_max_tokens": DEFAULT_GROUP_A_32B_MAX_TOKENS,
            "layered_stage_max_tokens": DEFAULT_LAYER_MAX_TOKENS,
            "temperature": DEFAULT_TEMPERATURE,
            "top_p": DEFAULT_TOP_P,
        },
        "tracks": tracks_out,
        "api_budget_accounting": budget_info or compute_harness_budget_limit(),
    }


# ---------------------------------------------------------------------------
# Wave H1 Zero-GPU, Zero-API Offline Dry-Run Test Suite
# ---------------------------------------------------------------------------

def run_dry_run_tests() -> int:
    """Pure CPU unit test verifying all Wave H1 / Gate H2 invariants."""
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    cfg = load_yaml(PARENT_CONFIG_PATH)
    cache_env = configure_safe_cache_env(cfg)
    assert cache_env.get("HF_HOME") and not cache_env["HF_HOME"].startswith("~")

    # 1. Verify exact 18-task selection
    tasks = select_18_harness_tasks()
    assert len(tasks) == 18
    dom_cnt = Counter(t["domain"] for t in tasks)
    assert all(dom_cnt[d] == 3 for d in DOMAINS), f"Expected 3 tasks/domain, got {dom_cnt}"

    # 2. Verify Gate H2 Neutral Manifest Sanitizer strips forbidden heuristic fields
    dirty_manifest = {
        "active_layers": [1],
        "camera": {"position": [8, 6, 8], "target": [0, 1, 0], "fov": 45},
        "scene_bbox": {"min": [-3, 0, -3], "max": [3, 4, 3], "size": [6, 4, 6]},
        "registry_objects": [
            {"key": "base", "type": "Group", "position": [0, 0, 0], "bbox_min": [-3, 0, -3], "bbox_max": [3, 1, 3], "bbox_size": [6, 1, 6]}
        ],
        "ui_controls_registered": ["Floods"],
        # Injected forbidden fields that MUST be stripped!
        "probe_score": 42.0,
        "floating_groups": [{"name": "roof", "min_y": 1.2}],
        "clipping_pairs": [{"group_a": "a", "group_b": "b"}],
        "sunken_groups": [],
        "out_of_bounds": True,
        "warning": "defect detected",
    }
    clean_m = sanitize_neutral_manifest(dirty_manifest)
    clean_json = json.dumps(clean_m)
    assert not find_forbidden_terms(clean_json), f"Sanitizer leaked forbidden terms: {find_forbidden_terms(clean_json)}"

    # 3. Verify Group B vs Group C strict variable isolation (both HF & OpenAI backends)
    brief = tasks[0]["brief"]
    prior_l1 = {1: "export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) { registry.base = new THREE.Group(); }"}
    sample_png = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal" / "diag_4view.png"
    assert sample_png.is_file(), f"Missing read-only smoke PNG for dry-run: {sample_png}"

    for st in (2, 3):
        mb = build_group_b_stage_messages(st, brief, prior_l1, dirty_manifest)
        mc_hf = build_group_c_stage_messages(st, brief, prior_l1, dirty_manifest, sample_png, backend="hf")
        mc_oai = build_group_c_stage_messages(st, brief, prior_l1, dirty_manifest, sample_png, backend="openai")
        iso_hf = assert_group_b_vs_c_isolation(st, brief, prior_l1, dirty_manifest, mb, mc_hf, expect_c_image=True)
        iso_oai = assert_group_b_vs_c_isolation(st, brief, prior_l1, dirty_manifest, mb, mc_oai, expect_c_image=True)
        assert iso_hf["shared_context_exact_match"] and iso_oai["shared_context_exact_match"]

        # Verify Group C with image_path=None (no error placeholder PNG after Stage 1 rollback!)
        mc_none = build_group_c_stage_messages(st, brief, {}, None, None, backend="hf")
        iso_none = assert_group_b_vs_c_isolation(st, brief, {}, None, build_group_b_stage_messages(st, brief, {}, None), mc_none, expect_c_image=False)
        assert iso_none["group_c_images"] == 0

    # Verify Retry prompt has 0 images & 0 forbidden heuristic words
    mr = build_layer_retry_messages(2, brief, "export function buildLayer2(){ broken( }", "SyntaxError: missing )", prior_l1, dirty_manifest)
    rt_txt, rt_imgs = extract_text_and_images_from_messages(mr)
    assert len(rt_imgs) == 0
    assert not find_forbidden_terms(rt_txt.replace(brief.strip(), "").replace(prior_l1[1], ""))

    # 4. Verify Retry & Rollback State Machine (all 3 branches)
    ok_ren = {"exec_ok": True, "non_blank_ok": True, "has_nan": False, "timed_out": False, "registry_manifest": clean_m, "probe_report": {"probe_score": 82.0}}
    bad_ren = {"exec_ok": False, "non_blank_ok": False, "has_nan": False, "timed_out": False, "layer_results": {"2": {"ok": False, "error": "ReferenceError: x"}}, "probe_report": {"probe_score": 0.0}}

    t_pass = decide_stage_transition(stage=2, prev_active_layers=prior_l1, prev_valid_dir="/d/s1", prev_valid_manifest=clean_m, prev_valid_diag_4view="/d/s1/diag_4view.png", attempt0_code="code2", attempt0_render=ok_ren, stage_dir="/d/s2")
    assert t_pass["accepted"] and not t_pass["retried"] and not t_pass["rolled_back"] and sorted(t_pass["active_layers"]) == [1, 2]

    t_retry_ok = decide_stage_transition(stage=2, prev_active_layers=prior_l1, prev_valid_dir="/d/s1", prev_valid_manifest=clean_m, prev_valid_diag_4view="/d/s1/diag_4view.png", attempt0_code="bad2", attempt0_render=bad_ren, attempt1_code="fixed2", attempt1_render=ok_ren, stage_dir="/d/s2")
    assert t_retry_ok["accepted"] and t_retry_ok["retried"] and not t_retry_ok["rolled_back"] and t_retry_ok["active_layers"][2] == "fixed2"

    t_rb = decide_stage_transition(stage=2, prev_active_layers=prior_l1, prev_valid_dir="/d/s1", prev_valid_manifest=clean_m, prev_valid_diag_4view="/d/s1/diag_4view.png", attempt0_code="bad2", attempt0_render=bad_ren, attempt1_code="stillbad2", attempt1_render=bad_ren, stage_dir="/d/s2")
    assert (not t_rb["accepted"]) and t_rb["retried"] and t_rb["rolled_back"] and sorted(t_rb["active_layers"]) == [1]
    assert t_rb["latest_valid_diag_4view"] == "/d/s1/diag_4view.png"  # NEVER corrupted with error placeholder!

    # 5. Verify N=18 Swap-Disagree Denominator & Exact scipy.stats.binomtest
    tids = [t["task_id"] for t in tasks]
    # 12 left wins, 2 right wins, 1 tie, 3 swap_disagree -> N=18, dec=14, cwr=12/18=0.6667, p=binomtest(12,14)
    mock_ptv: Dict[str, Dict[str, Any]] = {}
    for i, tid in enumerate(tids):
        if i < 12:
            v = "left_win"
        elif i < 14:
            v = "right_win"
        elif i == 14:
            v = "tie"
        else:
            v = "swap_disagree"
        mock_ptv[tid] = {"verdict": v, "ab_winner_raw": "A", "ba_winner_raw": "B"}
    agg = aggregate_pair_judgments("C_vs_B", "C", "B", tids, mock_ptv)
    assert agg["total_n"] == 18 and agg["left_wins"] == 12 and agg["right_wins"] == 2 and agg["ties"] == 1 and agg["swap_disagree"] == 3
    assert abs(agg["consistent_win_rate"] - round(12 / 18, 4)) < 1e-9
    exp_p = round(float(scipy_stats.binomtest(12, 14, 0.5, alternative="two-sided").pvalue), 6)
    assert abs(agg["p_value"] - exp_p) < 1e-9 and agg["statistically_significant_05"] is True

    # 6. Verify Dual Budget Cap Calculation (read-only from existing ledger)
    budget = compute_harness_budget_limit()
    assert budget["effective_budget_limit_rmb"] <= 25.0
    assert budget["effective_budget_limit_rmb"] <= round(budget["prior_baseline_rmb"] + 8.0 + 1e-6, 6)

    print(json.dumps({
        "dry_run_passed": True,
        "zero_gpu_enforced": True,
        "zero_api_calls": True,
        "tasks_selected": len(tasks),
        "domains_verified": dict(dom_cnt),
        "gate_h2_manifest_sanitizer_verified": True,
        "group_b_vs_c_isolation_verified": True,
        "retry_rollback_state_machine_verified": True,
        "binomtest_n18_swap_disagree_verified": {
            "W_L_T_SD": [agg["left_wins"], agg["right_wins"], agg["ties"], agg["swap_disagree"]],
            "consistent_win_rate": agg["consistent_win_rate"],
            "decisive_win_rate": agg["decisive_win_rate"],
            "p_value": agg["p_value"],
        },
        "dual_budget_fuse": {
            "prior_baseline_rmb": budget["prior_baseline_rmb"],
            "effective_budget_limit_rmb": budget["effective_budget_limit_rmb"],
            "remaining_budget_rmb": budget["remaining_budget_rmb"],
        },
    }, indent=2, ensure_ascii=False))
    return 0


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------

def parse_cli() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Zero-Training 3-Group Layered Harness Experiment Orchestrator.")
    parser.add_argument("--dry-run", action="store_true", help="Zero-GPU, zero-API unit verification suite.")
    parser.add_argument("--gate-h2-pilot", action="store_true", help="1-task (architecture_026, 32B) real payload capture for Gate H2.")
    parser.add_argument("--pilot-task-id", type=str, default="architecture_026")
    parser.add_argument("--stage", choices=("all", "8b", "32b", "judge", "aggregate"), default="all")
    parser.add_argument("--text-batch-size", type=int, default=DEFAULT_TEXT_BATCH_SIZE)
    parser.add_argument("--vision-batch-size", type=int, default=DEFAULT_VISION_BATCH_SIZE)
    parser.add_argument("--api-workers", type=int, default=3)
    parser.add_argument("--judge-workers", type=int, default=3)
    parser.add_argument("--render-workers", type=int, default=8)
    parser.add_argument("--render-timeout-s", type=int, default=25)
    parser.add_argument("--max-incremental-rmb", type=float, default=DEFAULT_MAX_INCREMENTAL_RMB)
    return parser.parse_args()


def main() -> int:
    args = parse_cli()
    if args.dry_run:
        return run_dry_run_tests()
    if args.gate_h2_pilot:
        return run_gate_h2_pilot(task_id=args.pilot_task_id, render_timeout_s=int(args.render_timeout_s))

    config = load_yaml(PARENT_CONFIG_PATH)
    configure_safe_cache_env(config)
    resolved = load_json(PARENT_RESOLVED_PATH)
    tasks = select_18_harness_tasks()

    if args.stage in ("all", "8b"):
        run_track_8b(
            tasks,
            config,
            resolved,
            text_batch_size=int(args.text_batch_size),
            vision_batch_size=int(args.vision_batch_size),
            render_workers=int(args.render_workers),
            render_timeout_s=int(args.render_timeout_s),
        )

    if args.stage in ("all", "32b"):
        run_track_32b(
            tasks,
            api_workers=int(args.api_workers),
            render_workers=int(args.render_workers),
            render_timeout_s=int(args.render_timeout_s),
            max_incremental_rmb=float(args.max_incremental_rmb),
        )

    if args.stage in ("all", "judge"):
        run_judge_stage(
            tasks,
            judge_workers=int(args.judge_workers),
            max_incremental_rmb=float(args.max_incremental_rmb),
        )

    if args.stage in ("all", "aggregate"):
        track_records: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
        present_tracks: List[str] = []
        for trk in TRACKS:
            has_any = False
            for grp in GROUPS:
                p = TRACKS_DIR / f"{trk}_{grp}.jsonl"
                if p.is_file():
                    has_any = True
                    for r in read_jsonl(p):
                        if r.get("task_id"):
                            track_records[(trk, grp, str(r["task_id"]))] = r
            if has_any:
                present_tracks.append(trk)

        judge_map: Dict[Tuple[str, str, str, str], Dict[str, Any]] = {}
        for row in read_jsonl(JUDGE_OUTPUT_PATH):
            k = (str(row.get("track", "")), str(row.get("pair_name", "")), str(row.get("task_id", "")), str(row.get("order", "")))
            if all(k):
                judge_map[k] = row

        summary = build_harness_summary(
            tasks,
            track_records,
            judge_map,
            budget_info=compute_harness_budget_limit(max_incremental_rmb=float(args.max_incremental_rmb)),
            active_tracks=present_tracks or list(TRACKS),
        )
        write_json_atomic(SUMMARY_OUTPUT_PATH, summary)
        print(f"[AGGREGATE] Wrote harness summary -> {SUMMARY_OUTPUT_PATH}", flush=True)
        for trk, td in summary["tracks"].items():
            print(f"\n=== Track {trk.upper()} ({td['model_id']}) ===", flush=True)
            for grp in GROUPS:
                gm = td["group_metrics"][grp]
                print(
                    f"  Group {grp} | Exec={gm['exec_at_1']*100:5.1f}% | NonBlank={gm['non_blank_at_1']*100:5.1f}% | "
                    f"Probe(all)={gm['probe_score_mean_all']} | Probe(run)={gm['probe_score_mean_runnable']} | "
                    f"Rollback={gm['rollback_stats']['rollback_layer_rate']*100:4.1f}% | "
                    f"E2E_Tok={gm['token_budget']['end_to_end_total_tokens_mean']}",
                    flush=True,
                )
            for pname, ps in td["pairwise_judgments"].items():
                print(
                    f"  {pname:8s} | W={ps['left_wins']:2d} L={ps['right_wins']:2d} T={ps['ties']:2d} SD={ps['swap_disagree']:2d} Inv={ps['invalid']} | "
                    f"ConsWin={ps['consistent_win_rate']*100:5.1f}% | DecWin={ps['decisive_win_rate']} | p={ps['p_value']}",
                    flush=True,
                )

    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        sys.exit(1)
