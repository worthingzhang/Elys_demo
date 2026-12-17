#!/usr/bin/env python3
"""Phase 5: Held-Out 30-Task 4-Group Controlled Paired Evaluation & Bidirectional Judge.

Implements the 4-group paired held-out evaluation matrix (+ G4+Guard):
  Core Shared-Draft Groups (30 held-out test tasks = 6 domains x 5 tasks):
    - G0      : Base Qwen3-VL-8B-Instruct single-shot (locks shared v1 code,
                diag_4view.png, clean_hero.png, and probe_report.json).
    - G3      : Base Qwen3-VL-8B-Instruct zero-shot visual + probe refinement.
    - G_novis : Model B matched same-data no-vision QLoRA (best_lora_novis_path.txt)
                + probe refinement (NO image).
    - G4      : Model A visual + probe QLoRA (best_lora_path.txt) + real diag_4view.png
                + probe refinement.
  Zero-Cost Engineering Supplement:
    - G4+Guard: Deterministic fallback picking G4 iff runnable (exec_ok & non_blank_ok
                & not has_nan & not timed_out), else falling back to G0.

  Main Judge (Qwen/Qwen3-VL-32B-Instruct via src/api_client.py, enable_thinking=False):
    - Bidirectional AB + BA on 5 core pairs (5 x 30 x 2 = 300 calls):
        G3_vs_G0, G_novis_vs_G0, G4_vs_G0, G4_vs_G_novis, G4_vs_G3.
    - Swap-Disagree strictly retained in total denominator N=30.
    - Exact two-sided scipy.stats.binomtest p-values on decisive pairs.

  Adapter Loading Fidelity:
    - Always calls configure_safe_cache_env() so HF/ModelScope caches stay on /.
    - Matches ms-swift 4.6.2 4-bit NF4 quantization skip list
      (llm_int8_skip_modules=["model.visual", "model.visual.merger",
      "model.visual.deepstack_merger_list", "lm_head"]) so ViT and Aligner remain
      in full bfloat16 precision identically to training across all groups.
    - Instantiates a fresh model per distinct weight configuration (Base -> unload ->
      G_novis -> unload -> G4 -> unload) so ZERO weight bleed can occur.
    - Audits loaded LoRA modules programmatically (verifying aligner LoRA active in G4
      and absent in G_novis, zero missing adapter keys).

  CLI Stages:
    --stage {all,generate,render,judge,aggregate}
    --dry-run   Zero-GPU, zero-API unit test suite for stats, guard, pairing, prompts,
                parser, and quantization/adapter config parity.
"""

from __future__ import annotations

import argparse
import gc
import hashlib
import json
import math
import multiprocessing as mp
import os
import re
import statistics
import sys
import threading
import time
import traceback
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import yaml
from scipy import stats as scipy_stats

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

# Configure safe HF/ModelScope cache env BEFORE importing torch/transformers
from src.local_vlm import LocalQwen3VL, configure_safe_cache_env  # noqa: E402
from src.api_client import (  # noqa: E402
    SiliconFlowAPIError,
    SiliconFlowAuthError,
    SiliconFlowBudgetExceededError,
    SiliconFlowCircuitBreakerError,
    SiliconFlowClient,
    build_multimodal_user_content,
)
from src.probes import extract_js_code, normalized_edit_distance  # noqa: E402
from src.prompts import (  # noqa: E402
    SYSTEM_JUDGE,
    build_g0_messages,
    build_g3_g4_g5_messages,
    build_g_novis_messages,
    build_judge_prompt,
)
from sandbox.render_worker import render_scene  # noqa: E402


# ---------------------------------------------------------------------------
# Constants & Canonical Definitions
# ---------------------------------------------------------------------------

DEFAULT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
DEFAULT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"
DEFAULT_TEST_TASKS_PATH = PROJECT_ROOT / "data" / "tasks_test.jsonl"
DEFAULT_EVAL_DIR = PROJECT_ROOT / "outputs" / "eval"
DEFAULT_BEST_G4_FILE = PROJECT_ROOT / "outputs" / "checkpoints" / "best_lora_path.txt"
DEFAULT_BEST_NOVIS_FILE = PROJECT_ROOT / "outputs" / "checkpoints" / "best_lora_novis_path.txt"

CORE_GROUPS: Tuple[str, ...] = ("G0", "G3", "G_novis", "G4")
ALL_REPORTED_GROUPS: Tuple[str, ...] = ("G0", "G3", "G_novis", "G4", "G4+Guard")

DOMAINS: Tuple[str, ...] = (
    "architecture",
    "indoor_diorama",
    "machines",
    "nature",
    "scifi_space",
    "interactive_toys",
)

SCORE_DIMENSIONS: Tuple[str, ...] = (
    "geometry_richness",
    "grounding_vertical",
    "anti_clipping",
    "framing_coverage",
    "ui_responsiveness",
)

MAIN_JUDGE_PAIRS: Tuple[Tuple[str, str, str], ...] = (
    ("G3_vs_G0", "G3", "G0"),
    ("G_novis_vs_G0", "G_novis", "G0"),
    ("G4_vs_G0", "G4", "G0"),
    ("G4_vs_G_novis", "G4", "G_novis"),
    ("G4_vs_G3", "G4", "G3"),
)

# Matches ms-swift 4.6.2 Qwen3-VL 4-bit NF4 training quantization skip list identically
MS_SWIFT_QWEN3VL_BNB_SKIP_MODULES: List[str] = [
    "model.visual",
    "model.visual.merger",
    "model.visual.deepstack_merger_list",
    "lm_head",
]

DEFAULT_G0_MAX_NEW_TOKENS = 2048
DEFAULT_REFINE_MAX_NEW_TOKENS = 3200
DEFAULT_TEMPERATURE = 0.2
DEFAULT_TOP_P = 0.9
DEFAULT_TEXT_BATCH_SIZE = 8
DEFAULT_VISION_BATCH_SIZE = 4

_VIS_OBS_RE = re.compile(r"<visual_observation>(.*?)</visual_observation>", re.DOTALL | re.IGNORECASE)
_EDIT_PLAN_RE = re.compile(r"<edit_plan>(.*?)</edit_plan>", re.DOTALL | re.IGNORECASE)
_JSON_OBJ_RE = re.compile(r"\{.*\}", re.DOTALL)


# ---------------------------------------------------------------------------
# Generic I/O, Hashing & Parsing Utilities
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


def parse_model_output(raw_text: str) -> Tuple[str, str, str]:
    """Extract (visual_observation, edit_plan, code_js) from model output."""
    text = (raw_text or "").strip()
    m_obs = _VIS_OBS_RE.search(text)
    m_plan = _EDIT_PLAN_RE.search(text)
    vis_obs = m_obs.group(1).strip() if m_obs else ""
    edit_plan = m_plan.group(1).strip() if m_plan else ""
    code_js = extract_js_code(text)
    return vis_obs, edit_plan, code_js


def parse_judge_json(raw_text: str) -> Tuple[str, str]:
    """Parse strict JSON judge output -> (winner_raw in {'A','B','TIE','INVALID'}, reason)."""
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
        winner = str(obj.get("winner", "")).strip().upper()
        reason = str(obj.get("reason", "")).strip()
        if winner in {"A", "B", "TIE"}:
            return winner, reason
        if winner in {"CANDIDATE A", "LEFT"}:
            return "A", reason
        if winner in {"CANDIDATE B", "RIGHT"}:
            return "B", reason
        return "INVALID", f"unexpected_winner={winner!r} | {reason}"

    m_w = re.search(r'"winner"\s*:\s*"(A|B|TIE)"', cleaned, flags=re.IGNORECASE)
    if m_w:
        winner = m_w.group(1).upper()
        m_r = re.search(r'"reason"\s*:\s*"(.*)', cleaned, flags=re.DOTALL)
        reason = m_r.group(1).strip().rstrip('"} ') if m_r else ""
        return winner, reason[:400]

    return "INVALID", f"unparseable_json: {cleaned[:200]}"


def map_judge_winner(winner_raw: str, order: str) -> str:
    """Map raw judge verdict ('A'|'B'|'TIE'|'INVALID') to canonical ('left'|'right'|'TIE'|'INVALID')."""
    w = (winner_raw or "").strip().upper()
    if w == "TIE":
        return "TIE"
    if order == "AB":
        if w == "A":
            return "left"
        if w == "B":
            return "right"
    elif order == "BA":
        if w == "A":
            return "right"
        if w == "B":
            return "left"
    return "INVALID"


def is_runnable(probe_report: Optional[Dict[str, Any]]) -> bool:
    """Deterministic hard-gate runnability predicate."""
    if not isinstance(probe_report, dict):
        return False
    return bool(
        probe_report.get("exec_ok", False)
        and probe_report.get("non_blank_ok", False)
        and not probe_report.get("has_nan", False)
        and not probe_report.get("timed_out", False)
    )


def load_valid_probe_report(render_dir: Path) -> Optional[Dict[str, Any]]:
    report_path = render_dir / "probe_report.json"
    diag_path = render_dir / "diag_4view.png"
    hero_path = render_dir / "clean_hero.png"
    js_path = render_dir / "scene.js"
    if not (report_path.is_file() and diag_path.is_file() and hero_path.is_file() and js_path.is_file()):
        return None
    if diag_path.stat().st_size < 512 or hero_path.stat().st_size < 512:
        return None
    try:
        data = json.loads(report_path.read_text(encoding="utf-8"))
        if isinstance(data, dict) and "exec_ok" in data and "probe_score" in data:
            return data
    except Exception:
        return None
    return None


def resolve_local_hf_snapshot(model_id: str, config: Dict[str, Any]) -> str:
    """Resolve model_id to its cached local snapshot if available."""
    cache_env = configure_safe_cache_env(config)
    if Path(model_id).exists():
        return str(Path(model_id).resolve())

    hf_hub_dir = Path(cache_env["HF_HUB_CACHE"])
    repo_dir = hf_hub_dir / ("models--" + model_id.replace("/", "--")) / "snapshots"
    if repo_dir.is_dir():
        for snap in sorted(repo_dir.iterdir()):
            if snap.is_dir() and (snap / "config.json").is_file() and list(snap.glob("*.safetensors")):
                return str(snap.resolve())

    ms_dir = Path(cache_env["MODELSCOPE_CACHE"]) / "hub" / "models" / model_id
    if ms_dir.is_dir() and (ms_dir / "config.json").is_file() and list(ms_dir.glob("*.safetensors")):
        return str(ms_dir.resolve())

    return model_id


def read_best_lora_path(path_file: Path, label: str) -> Path:
    if not path_file.is_file():
        raise FileNotFoundError(f"Missing {label} checkpoint pointer file: {path_file}")
    raw = path_file.read_text(encoding="utf-8").strip()
    if not raw:
        raise ValueError(f"Empty {label} checkpoint pointer file: {path_file}")
    ckpt = Path(raw).resolve()
    if not ckpt.is_dir() or not (ckpt / "adapter_config.json").is_file():
        raise FileNotFoundError(f"Invalid {label} adapter directory (missing adapter_config.json): {ckpt}")
    has_weights = (ckpt / "adapter_model.safetensors").is_file() or (ckpt / "adapter_model.bin").is_file()
    if not has_weights:
        raise FileNotFoundError(f"Invalid {label} adapter directory (missing adapter_model weights): {ckpt}")
    return ckpt


# ---------------------------------------------------------------------------
# Fidelity-Verified Local Qwen3-VL Evaluator Wrapper
# ---------------------------------------------------------------------------

def build_eval_bnb_config(quant_bits: int) -> Optional[Any]:
    """Build BitsAndBytesConfig matching ms-swift 4.6.2 training quantization 1:1.

    Crucially passes `llm_int8_skip_modules` for `model.visual`, `model.visual.merger`,
    `model.visual.deepstack_merger_list`, and `lm_head` so ViT and Aligner remain in
    full bfloat16 precision identically to ms-swift QLoRA training.
    """
    if int(quant_bits) != 4:
        return None
    import torch
    from transformers import BitsAndBytesConfig

    return BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16,
        bnb_4bit_use_double_quant=True,
        llm_int8_skip_modules=list(MS_SWIFT_QWEN3VL_BNB_SKIP_MODULES),
    )


def inspect_adapter_files(adapter_dir: Path) -> Dict[str, Any]:
    """Read adapter_config.json & adapter weight keys without touching GPU."""
    cfg_path = adapter_dir / "adapter_config.json"
    adapter_cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    is_swift_native = ("swift_type" in adapter_cfg) or ("extra_state_keys" in adapter_cfg)

    weight_keys: List[str] = []
    st_path = adapter_dir / "adapter_model.safetensors"
    bin_path = adapter_dir / "adapter_model.bin"
    if st_path.is_file():
        from safetensors import safe_open

        with safe_open(str(st_path), framework="pt", device="cpu") as f:
            weight_keys = list(f.keys())
    elif bin_path.is_file():
        import torch

        sd = torch.load(str(bin_path), map_location="cpu", weights_only=True)
        weight_keys = list(sd.keys())

    llm_lora_keys = [k for k in weight_keys if "language_model" in k and ("lora_A" in k or "lora_B" in k)]
    aligner_lora_keys = [
        k for k in weight_keys
        if ("visual.merger" in k or "deepstack_merger_list" in k) and ("lora_A" in k or "lora_B" in k)
    ]
    vit_block_lora_keys = [
        k for k in weight_keys
        if "visual.blocks" in k and ("lora_A" in k or "lora_B" in k)
    ]
    modules_to_save_keys = [k for k in weight_keys if "modules_to_save" in k]

    return {
        "adapter_dir": str(adapter_dir.resolve()),
        "is_swift_native": is_swift_native,
        "peft_type": adapter_cfg.get("peft_type"),
        "r": adapter_cfg.get("r"),
        "lora_alpha": adapter_cfg.get("lora_alpha"),
        "use_rslora": adapter_cfg.get("use_rslora"),
        "target_modules": adapter_cfg.get("target_modules"),
        "modules_to_save": adapter_cfg.get("modules_to_save") or [],
        "total_weight_tensors": len(weight_keys),
        "llm_lora_tensors": len(llm_lora_keys),
        "aligner_lora_tensors": len(aligner_lora_keys),
        "vit_block_lora_tensors": len(vit_block_lora_keys),
        "modules_to_save_tensors": len(modules_to_save_keys),
    }


def audit_loaded_adapter(model: Any, adapter_dir: Path, expected_mode: str) -> Dict[str, Any]:
    """Programmatically verify adapter weights & aligner precision on the live loaded model."""
    import torch

    file_info = inspect_adapter_files(adapter_dir)

    llm_active_lora = 0
    aligner_active_lora = 0
    vit_active_lora = 0
    aligner_base_dtypes: Counter[str] = Counter()
    aligner_base_classes: Counter[str] = Counter()
    nonzero_aligner_lora_b = 0
    nonzero_llm_lora_b = 0

    for name, mod in model.named_modules():
        has_lora_a = hasattr(mod, "lora_A") and isinstance(getattr(mod, "lora_A"), torch.nn.ModuleDict) and len(mod.lora_A) > 0
        if has_lora_a:
            lora_b_norm = 0.0
            if hasattr(mod, "lora_B") and "default" in mod.lora_B:
                with torch.no_grad():
                    lora_b_norm = float(mod.lora_B["default"].weight.detach().float().norm().item())
            if "language_model" in name:
                llm_active_lora += 1
                if lora_b_norm > 0.0:
                    nonzero_llm_lora_b += 1
            elif "visual.merger" in name or "deepstack_merger_list" in name:
                aligner_active_lora += 1
                if lora_b_norm > 0.0:
                    nonzero_aligner_lora_b += 1
                base_l = getattr(mod, "base_layer", None)
                if base_l is not None:
                    aligner_base_classes[type(base_l).__name__] += 1
                    if hasattr(base_l, "weight") and base_l.weight is not None:
                        aligner_base_dtypes[str(base_l.weight.dtype)] += 1
            elif "visual.blocks" in name:
                vit_active_lora += 1
        elif ("visual.merger" in name or "deepstack_merger_list" in name) and name.endswith(("linear_fc1", "linear_fc2")):
            aligner_base_classes[type(mod).__name__] += 1
            if hasattr(mod, "weight") and mod.weight is not None:
                aligner_base_dtypes[str(mod.weight.dtype)] += 1

    checks_passed = True
    warnings_list: List[str] = []

    if llm_active_lora == 0 or nonzero_llm_lora_b == 0:
        checks_passed = False
        warnings_list.append(
            f"Expected active non-zero LLM LoRA modules, found active={llm_active_lora}, nonzero_B={nonzero_llm_lora_b}"
        )

    if expected_mode == "visual":
        if file_info["aligner_lora_tensors"] > 0 and (aligner_active_lora == 0 or nonzero_aligner_lora_b == 0):
            checks_passed = False
            warnings_list.append(
                f"Model A (visual) saved {file_info['aligner_lora_tensors']} aligner LoRA tensors, "
                f"but live model has active={aligner_active_lora}, nonzero_B={nonzero_aligner_lora_b}"
            )
    elif expected_mode == "novis":
        if aligner_active_lora != 0:
            checks_passed = False
            warnings_list.append(
                f"Model B (novis) expected 0 aligner LoRA modules (freeze_aligner=true), found {aligner_active_lora}"
            )

    if llm_active_lora * 2 != file_info["llm_lora_tensors"]:
        checks_passed = False
        warnings_list.append(
            f"LLM LoRA tensor count mismatch: live={llm_active_lora * 2} vs saved={file_info['llm_lora_tensors']}"
        )
    if aligner_active_lora * 2 != file_info["aligner_lora_tensors"]:
        checks_passed = False
        warnings_list.append(
            f"Aligner LoRA tensor count mismatch: live={aligner_active_lora * 2} vs saved={file_info['aligner_lora_tensors']}"
        )

    if vit_active_lora != 0:
        warnings_list.append(f"Unexpected ViT block LoRA modules ({vit_active_lora}); freeze_vit=true expected 0.")

    return {
        "expected_mode": expected_mode,
        "checks_passed": checks_passed,
        "warnings": warnings_list,
        "file_info": file_info,
        "live_model": {
            "llm_active_lora_modules": llm_active_lora,
            "llm_active_lora_tensors": llm_active_lora * 2,
            "llm_nonzero_lora_b_modules": nonzero_llm_lora_b,
            "aligner_active_lora_modules": aligner_active_lora,
            "aligner_active_lora_tensors": aligner_active_lora * 2,
            "aligner_nonzero_lora_b_modules": nonzero_aligner_lora_b,
            "total_active_lora_tensors": (llm_active_lora + aligner_active_lora) * 2,
            "vit_active_lora_modules": vit_active_lora,
            "aligner_base_layer_classes": dict(aligner_base_classes),
            "aligner_base_layer_dtypes": dict(aligner_base_dtypes),
            "bnb_skip_modules_applied": list(MS_SWIFT_QWEN3VL_BNB_SKIP_MODULES),
        },
    }


class EvalQwen3VL(LocalQwen3VL):
    """Evaluation subclass of LocalQwen3VL with ms-swift quantization parity & adapter audit.

    Guarantees:
    - Resolves local cached HF snapshot when present.
    - Uses identical `llm_int8_skip_modules` as ms-swift training when quant_bits=4.
    - Supports both PEFT and Swift-native adapters seamlessly without weight bleed.
    """

    def __init__(self, *args: Any, expected_adapter_mode: Optional[str] = None, **kwargs: Any) -> None:
        self.expected_adapter_mode = expected_adapter_mode
        self.adapter_audit: Optional[Dict[str, Any]] = None
        super().__init__(*args, **kwargs)

    def _resolve_model_source(self) -> str:
        return resolve_local_hf_snapshot(self.model_id, self._config)

    def load(self) -> None:
        import torch
        from transformers import AutoProcessor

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
        if self.attn_implementation:
            load_kwargs["attn_implementation"] = self.attn_implementation

        if self.quant_bits == 4:
            load_kwargs["quantization_config"] = build_eval_bnb_config(4)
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

        if self.lora_path:
            self.load_lora(self.lora_path)

    def load_lora(self, adapter_path: Any) -> None:
        adapter_dir = Path(adapter_path).resolve()
        if self.base_model is None:
            self.lora_path = str(adapter_dir)
            self.load()
            return

        file_info = inspect_adapter_files(adapter_dir)
        if file_info["is_swift_native"]:
            from swift.tuners import Swift

            self.model = Swift.from_pretrained(self.base_model, str(adapter_dir), is_trainable=False)
        else:
            from peft import PeftModel

            self.model = PeftModel.from_pretrained(self.base_model, str(adapter_dir), is_trainable=False)

        self.model.eval()
        self._active_lora_path = str(adapter_dir)

        if self.expected_adapter_mode:
            self.adapter_audit = audit_loaded_adapter(self.model, adapter_dir, self.expected_adapter_mode)
            if not self.adapter_audit["checks_passed"]:
                raise RuntimeError(
                    f"Adapter fidelity check FAILED for mode={self.expected_adapter_mode} "
                    f"({adapter_dir}): {self.adapter_audit['warnings']}"
                )

    def generate_batch_padded(
        self,
        batch_messages: Sequence[List[Dict[str, Any]]],
        *,
        temperature: float = DEFAULT_TEMPERATURE,
        top_p: float = DEFAULT_TOP_P,
        max_new_tokens: int = DEFAULT_REFINE_MAX_NEW_TOKENS,
        expect_image_per_sample: bool = False,
        seed: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """Left-padded batched generation for both text-only and multimodal Qwen3-VL inputs.

        Guarantees:
        - Exact per-item unpadded prompt_tokens via attention_mask sum.
        - Exact per-item image_pad_tokens == 1024 assertion when expect_image_per_sample=True.
        - Clean EOS/PAD trimming of each generated sequence before decoding.
        """
        import torch
        from src.local_vlm import _normalize_messages_and_images

        if self.model is None or self.processor is None:
            self.load()
        if not batch_messages:
            return []

        tokenizer = self.processor.tokenizer
        orig_padding_side = getattr(tokenizer, "padding_side", "right")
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
                msgs,
                images=None,
                min_pixels=self.min_pixels,
                max_pixels=self.max_pixels,
            )
            prompt_texts.append(
                self.processor.apply_chat_template(
                    norm_msgs,
                    tokenize=False,
                    add_generation_prompt=True,
                )
            )
            if expect_image_per_sample and len(pil_imgs) != 1:
                raise ValueError(f"Expected exactly 1 image per multimodal sample, got {len(pil_imgs)}")
            if (not expect_image_per_sample) and len(pil_imgs) != 0:
                raise ValueError(f"Expected 0 images for text-only batch, got {len(pil_imgs)}")
            flat_images.extend(pil_imgs)

        try:
            proc_kwargs: Dict[str, Any] = {
                "text": prompt_texts,
                "padding": True,
                "return_tensors": "pt",
            }
            if flat_images:
                proc_kwargs["images"] = flat_images

            inputs = self.processor(**proc_kwargs)
            if expect_image_per_sample:
                img_pad_id = tokenizer.convert_tokens_to_ids("<|image_pad|>")
                for bi in range(len(batch_messages)):
                    n_img = int((inputs["input_ids"][bi] == img_pad_id).sum().item())
                    if n_img != self.image_max_token_num:
                        raise AssertionError(
                            f"Sample {bi} image_pad_tokens={n_img} != expected {self.image_max_token_num}"
                        )

            model_device = next(self.model.parameters()).device
            inputs = {
                k: v.to(model_device) if hasattr(v, "to") else v
                for k, v in inputs.items()
            }
            padded_input_len = int(inputs["input_ids"].shape[1])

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
                output_ids = self.model.generate(**inputs, **gen_kwargs)
            batch_latency = time.monotonic() - t0
            per_item_latency = round(batch_latency / len(batch_messages), 4)

            results: List[Dict[str, Any]] = []
            for bi in range(len(batch_messages)):
                p_toks = int(inputs["attention_mask"][bi].sum().item())
                raw_gen = output_ids[bi][padded_input_len:].tolist()
                clean_ids = _trim_generated_ids(raw_gen, eos_ids, pad_id)
                c_toks = len(clean_ids)
                decoded = tokenizer.decode(clean_ids, skip_special_tokens=True)
                results.append({
                    "text": decoded,
                    "prompt_tokens": p_toks,
                    "completion_tokens": c_toks,
                    "latency_s": per_item_latency,
                    "batch_latency_s": round(batch_latency, 4),
                    "batch_size": len(batch_messages),
                })

            del inputs, output_ids
            return results
        finally:
            tokenizer.padding_side = orig_padding_side


def _trim_generated_ids(token_ids: Sequence[int], eos_ids: set[int], pad_id: int) -> List[int]:
    """Stop cleanly at first EOS token and strip any trailing PAD tokens."""
    out: List[int] = []
    for tok in token_ids:
        t = int(tok)
        if t in eos_ids:
            break
        out.append(t)
    while out and out[-1] == pad_id:
        out.pop()
    return out


def check_orphan_sandbox_chrome() -> int:
    """Count any lingering headless Chrome processes tied to sandbox renders."""
    import subprocess

    try:
        out = subprocess.check_output(["ps", "-eo", "pid,args"], text=True)
        hits = [
            line for line in out.splitlines()
            if "threejs_render_" in line or ("chrome" in line.lower() and "swiftshader" in line.lower())
        ]
        return len(hits)
    except Exception:
        return -1


def _release_gpu_memory() -> None:
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.ipc_collect()
    except Exception:
        pass


# ---------------------------------------------------------------------------
# Isolated CPU Render Worker Helper
# ---------------------------------------------------------------------------

def _render_worker_task(args: Tuple[str, str, str, str, int]) -> Tuple[str, str, Dict[str, Any]]:
    task_id, group, code_js, output_dir, timeout_s = args
    probe = render_scene(
        code_js=code_js,
        output_dir=output_dir,
        task_id=f"{task_id}_{group}",
        timeout_s=timeout_s,
    )
    return task_id, group, probe


def render_missing_for_groups(
    tasks: Sequence[Dict[str, Any]],
    groups: Sequence[str],
    gen_map: Dict[Tuple[str, str], Dict[str, Any]],
    renders_root: Path,
    generations_path: Path,
    *,
    timeout_s: int = 25,
    max_workers: int = 8,
) -> int:
    """Render any unrendered scenes for `groups` in an isolated spawn CPU ProcessPool."""
    jobs: List[Tuple[str, str, str, str, int]] = []
    reused = 0

    for task in tasks:
        tid = str(task["task_id"])
        for group in groups:
            rec = gen_map.get((tid, group))
            if rec is None:
                continue
            rdir = renders_root / f"{tid}_{group}"
            existing_probe = load_valid_probe_report(rdir)
            code_js = str(rec.get("code_js") or "")
            existing_js_path = rdir / "scene.js"
            code_matches = (
                existing_js_path.is_file()
                and sha256_text(existing_js_path.read_text(encoding="utf-8")) == sha256_text(code_js)
            )
            if existing_probe is not None and code_matches:
                rec["render_dir"] = str(rdir.resolve())
                rec["probe_report"] = existing_probe
                reused += 1
            else:
                jobs.append((tid, group, code_js, str(rdir.resolve()), int(timeout_s)))

    if not jobs:
        print(f"[RENDER] Groups {list(groups)}: all {reused} scenes already rendered on disk.", flush=True)
        _save_generations_compacted(generations_path, tasks, gen_map)
        return 0

    print(
        f"[RENDER] Groups {list(groups)}: rendering {len(jobs)} scenes "
        f"(reused={reused}, workers={max_workers}, timeout={timeout_s}s)...",
        flush=True,
    )
    t0 = time.monotonic()
    completed = 0
    ctx = mp.get_context("spawn")
    with ProcessPoolExecutor(max_workers=max(1, int(max_workers)), mp_context=ctx) as pool:
        future_map = {pool.submit(_render_worker_task, job): (job[0], job[1], job[3]) for job in jobs}
        for fut in as_completed(future_map):
            tid, group, rdir_str = future_map[fut]
            _, _, probe = fut.result()
            rec = gen_map[(tid, group)]
            rec["render_dir"] = rdir_str
            rec["probe_report"] = probe
            completed += 1
            if completed % 10 == 0 or completed == len(jobs):
                print(
                    f"[RENDER] {completed}/{len(jobs)} done "
                    f"(latest={tid}/{group} exec={probe.get('exec_ok')} "
                    f"nonBlank={probe.get('non_blank_ok')} score={probe.get('probe_score')})",
                    flush=True,
                )

    _save_generations_compacted(generations_path, tasks, gen_map)
    orphans = check_orphan_sandbox_chrome()
    print(f"[RENDER] Completed {len(jobs)} renders in {time.monotonic() - t0:.1f}s (orphan_chrome={orphans}).", flush=True)
    return len(jobs)


def _save_generations_compacted(
    generations_path: Path,
    tasks: Sequence[Dict[str, Any]],
    gen_map: Dict[Tuple[str, str], Dict[str, Any]],
) -> None:
    """Persist generations.jsonl deterministically ordered by (task order, group order)."""
    ordered: List[Dict[str, Any]] = []
    seen: set[Tuple[str, str]] = set()
    for task in tasks:
        tid = str(task["task_id"])
        for group in CORE_GROUPS:
            key = (tid, group)
            if key in gen_map:
                ordered.append(gen_map[key])
                seen.add(key)
    for key, rec in sorted(gen_map.items()):
        if key not in seen:
            ordered.append(rec)
    write_jsonl_atomic(generations_path, ordered)


# ---------------------------------------------------------------------------
# Generation Stage (Strict Shared-Draft Pairing & Zero Weight Bleed)
# ---------------------------------------------------------------------------

def _is_generation_checkpoint_valid(
    rec: Optional[Dict[str, Any]],
    group: str,
    g0_rec: Optional[Dict[str, Any]],
    g0_diag_sha256: Optional[str],
) -> bool:
    if rec is None:
        return False
    if not rec.get("raw_output"):
        return False
    if group == "G0":
        return bool(rec.get("code_sha256"))
    if g0_rec is None:
        return False
    expected_v1_sha = g0_rec.get("code_sha256")
    if rec.get("v1_source_sha256") != expected_v1_sha:
        return False
    if group in ("G3", "G4"):
        if not g0_diag_sha256 or rec.get("input_image_sha256") != g0_diag_sha256:
            return False
    elif group == "G_novis":
        if rec.get("input_image_path") is not None or rec.get("input_image_sha256") is not None:
            return False
    return True


def _run_batched_group_generation(
    vlm: EvalQwen3VL,
    items: Sequence[Tuple[Dict[str, Any], List[Dict[str, Any]]]],
    *,
    group_label: str,
    batch_size: int,
    temperature: float,
    top_p: float,
    max_new_tokens: int,
    expect_image_per_sample: bool,
    base_seed: int,
    on_batch_done: Any,
) -> None:
    """Execute left-padded batched generation with automatic OOM batch-size halving."""
    import torch

    # Sort by approximate prompt length so samples in the same batch have minimal left padding
    sorted_items = sorted(items, key=lambda pair: len(json.dumps(pair[1], ensure_ascii=False)))
    cur_bs = max(1, int(batch_size))
    idx = 0
    done = 0
    total = len(sorted_items)
    t_start = time.monotonic()

    while idx < total:
        chunk = sorted_items[idx : idx + cur_bs]
        chunk_msgs = [pair[1] for pair in chunk]
        chunk_seed = base_seed + idx * 31
        try:
            batch_res = vlm.generate_batch_padded(
                chunk_msgs,
                temperature=temperature,
                top_p=top_p,
                max_new_tokens=max_new_tokens,
                expect_image_per_sample=expect_image_per_sample,
                seed=chunk_seed,
            )
            batch_gen_toks = sum(int(r["completion_tokens"]) for r in batch_res)
            batch_lat = float(batch_res[0]["batch_latency_s"]) if batch_res else 0.0
            for (task, _msgs), res in zip(chunk, batch_res):
                on_batch_done(task, res)
            idx += len(chunk)
            done += len(chunk)
            elapsed = time.monotonic() - t_start
            eta_s = (total - done) / max(done / max(elapsed, 1e-3), 1e-6)
            tps = batch_gen_toks / max(batch_lat, 1e-3)
            vram_gb = (
                torch.cuda.memory_allocated() / (1024**3)
                if torch.cuda.is_available()
                else 0.0
            )
            print(
                f"[GEN:{group_label}] {done:2d}/{total} (last={chunk[-1][0]['task_id']}) | "
                f"bs={len(chunk)} | batch={batch_lat:.1f}s ({tps:.1f} tok/s) | "
                f"VRAM={vram_gb:.2f}GiB | ETA={eta_s/60:.1f}m",
                flush=True,
            )
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
        except torch.cuda.OutOfMemoryError:
            print(
                f"[GEN:{group_label}:WARN] CUDA OOM at bs={cur_bs}; clearing cache and halving batch_size.",
                flush=True,
            )
            _release_gpu_memory()
            if cur_bs == 1:
                raise
            cur_bs = max(1, cur_bs // 2)


def run_generation_stage(
    tasks: Sequence[Dict[str, Any]],
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    eval_dir: Path,
    *,
    best_g4_file: Path,
    best_novis_file: Path,
    groups_to_run: Sequence[str] = CORE_GROUPS,
    temperature: float = DEFAULT_TEMPERATURE,
    top_p: float = DEFAULT_TOP_P,
    g0_max_new_tokens: int = DEFAULT_G0_MAX_NEW_TOKENS,
    refine_max_new_tokens: int = DEFAULT_REFINE_MAX_NEW_TOKENS,
    text_batch_size: int = DEFAULT_TEXT_BATCH_SIZE,
    vision_batch_size: int = DEFAULT_VISION_BATCH_SIZE,
    render_workers: int = 8,
    render_timeout_s: int = 25,
) -> Tuple[Dict[Tuple[str, str], Dict[str, Any]], Dict[str, Any]]:
    """Run G0 -> render G0 -> G3 -> G_novis -> G4 with strict VRAM release between models."""
    configure_safe_cache_env(config)

    generations_path = eval_dir / "generations.jsonl"
    renders_root = eval_dir / "renders"
    adapter_audit_path = eval_dir / "adapter_loading_audit.json"

    gen_map: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for row in read_jsonl(generations_path):
        tid = row.get("task_id")
        grp = row.get("group")
        if tid and grp:
            gen_map[(str(tid), str(grp))] = row

    adapter_audits: Dict[str, Any] = {}
    if adapter_audit_path.is_file():
        try:
            adapter_audits = load_json(adapter_audit_path)
        except Exception:
            adapter_audits = {}

    hw = resolved.get("hardware", {}) or {}
    student_model = str(hw.get("student_model") or "Qwen/Qwen3-VL-8B-Instruct")
    quant_bits = int(hw.get("quant_bits") or 4)
    gpu_idx = hw.get("selected_gpu_index")
    base_seed = int((config.get("project") or {}).get("seed", 42))

    # Ensure GPU selection stays pinned to resolved GPU 0 if not already pinned by caller
    if gpu_idx is not None and "CUDA_VISIBLE_DEVICES" not in os.environ:
        os.environ["CUDA_VISIBLE_DEVICES"] = str(int(gpu_idx))

    # --- Step 1: G0 (Base Single-Shot, Left-Padded Batched) ---
    if "G0" in groups_to_run:
        missing_g0 = [
            t for t in tasks
            if not _is_generation_checkpoint_valid(gen_map.get((str(t["task_id"]), "G0")), "G0", None, None)
        ]
        if missing_g0:
            print(
                f"[GEN:G0] Loading fresh Base {student_model} ({quant_bits}-bit, bs={text_batch_size}, "
                f"max_new_tokens={g0_max_new_tokens}) for {len(missing_g0)} tasks...",
                flush=True,
            )
            vlm = EvalQwen3VL(
                model_id=student_model,
                quant_bits=quant_bits,
                lora_path=None,
                device_index=gpu_idx,
                config_path=DEFAULT_CONFIG_PATH,
                resolved_models_path=DEFAULT_RESOLVED_PATH,
                load_immediately=True,
            )
            try:
                g0_items = [(t, build_g0_messages(str(t["brief"]))) for t in missing_g0]

                def _on_g0_done(task: Dict[str, Any], res: Dict[str, Any]) -> None:
                    tid = str(task["task_id"])
                    vis_obs, edit_plan, code_js = parse_model_output(res["text"])
                    code_sha = sha256_text(code_js)
                    rec = {
                        "task_id": tid,
                        "domain": str(task["domain"]),
                        "title": str(task.get("title", "")),
                        "group": "G0",
                        "model_id": student_model,
                        "quant_bits": quant_bits,
                        "adapter_path": None,
                        "v1_source_sha256": code_sha,
                        "input_image_path": None,
                        "input_image_sha256": None,
                        "raw_output": res["text"],
                        "visual_observation": vis_obs,
                        "edit_plan": edit_plan,
                        "code_js": code_js,
                        "code_sha256": code_sha,
                        "edit_distance_from_v1": 0.0,
                        "prompt_tokens": int(res["prompt_tokens"]),
                        "completion_tokens": int(res["completion_tokens"]),
                        "total_tokens": int(res["prompt_tokens"]) + int(res["completion_tokens"]),
                        "latency_s": float(res["latency_s"]),
                        "batch_size": int(res.get("batch_size", 1)),
                        "timestamp_utc": utc_now_iso(),
                        "render_dir": str((renders_root / f"{tid}_G0").resolve()),
                        "probe_report": None,
                    }
                    gen_map[(tid, "G0")] = rec
                    append_jsonl_locked(generations_path, rec)

                _run_batched_group_generation(
                    vlm,
                    g0_items,
                    group_label="G0",
                    batch_size=text_batch_size,
                    temperature=temperature,
                    top_p=top_p,
                    max_new_tokens=g0_max_new_tokens,
                    expect_image_per_sample=False,
                    base_seed=base_seed + 1000,
                    on_batch_done=_on_g0_done,
                )
            finally:
                vlm.unload()
                del vlm
                _release_gpu_memory()
        else:
            print(f"[GEN:G0] All {len(tasks)} G0 generations already checkpointed.", flush=True)

        # Render G0 BEFORE any refinement group so v1 diag_4view.png & probe_report.json are locked!
        # GPU is already cleanly released above so spawn CPU pool is 100% CUDA-safe.
        render_missing_for_groups(
            tasks=tasks,
            groups=("G0",),
            gen_map=gen_map,
            renders_root=renders_root,
            generations_path=generations_path,
            timeout_s=render_timeout_s,
            max_workers=render_workers,
        )

    # Lock G0 shared-draft lookup (code + diag_4view.png + probe_report)
    g0_diag_sha_map: Dict[str, str] = {}
    g0_diag_path_map: Dict[str, Path] = {}
    for task in tasks:
        tid = str(task["task_id"])
        g0_rec = gen_map.get((tid, "G0"))
        if g0_rec is not None:
            rdir = Path(str(g0_rec.get("render_dir") or (renders_root / f"{tid}_G0")))
            diag_p = rdir / "diag_4view.png"
            if diag_p.is_file():
                g0_diag_path_map[tid] = diag_p.resolve()
                g0_diag_sha_map[tid] = sha256_file(diag_p)
            if g0_rec.get("probe_report") is None:
                pr = load_valid_probe_report(rdir)
                if pr is not None:
                    g0_rec["probe_report"] = pr

    # --- Step 2..4: Refinement Groups (each loads a fresh clean model instance) ---
    refine_specs: List[Tuple[str, Optional[Path], Optional[str], bool, int]] = []
    if "G3" in groups_to_run:
        refine_specs.append(("G3", None, None, True, 3000))
    if "G_novis" in groups_to_run:
        novis_ckpt = read_best_lora_path(best_novis_file, "G_novis (Model B)")
        refine_specs.append(("G_novis", novis_ckpt, "novis", False, 5000))
    if "G4" in groups_to_run:
        g4_ckpt = read_best_lora_path(best_g4_file, "G4 (Model A)")
        refine_specs.append(("G4", g4_ckpt, "visual", True, 7000))

    for group, adapter_dir, expected_mode, uses_image, seed_offset in refine_specs:
        missing = []
        for task in tasks:
            tid = str(task["task_id"])
            g0_rec = gen_map.get((tid, "G0"))
            if g0_rec is None or g0_rec.get("probe_report") is None:
                raise RuntimeError(f"Cannot generate {group} for {tid}: missing rendered G0 baseline!")
            if uses_image and tid not in g0_diag_path_map:
                raise RuntimeError(f"Cannot generate {group} for {tid}: missing G0 diag_4view.png!")
            if not _is_generation_checkpoint_valid(
                gen_map.get((tid, group)),
                group,
                g0_rec,
                g0_diag_sha_map.get(tid),
            ):
                missing.append(task)

        if not missing:
            print(f"[GEN:{group}] All {len(tasks)} generations already checkpointed & SHA-256 matched to G0.", flush=True)
            if adapter_dir is not None and group not in adapter_audits:
                adapter_audits[group] = {"file_info": inspect_adapter_files(adapter_dir), "note": "reused_from_checkpoint"}
            continue

        grp_bs = vision_batch_size if uses_image else text_batch_size
        print(
            f"[GEN:{group}] Loading fresh {student_model} ({quant_bits}-bit, adapter={adapter_dir}, "
            f"bs={grp_bs}, max_new_tokens={refine_max_new_tokens}) for {len(missing)} tasks...",
            flush=True,
        )
        vlm = EvalQwen3VL(
            model_id=student_model,
            quant_bits=quant_bits,
            lora_path=adapter_dir,
            expected_adapter_mode=expected_mode,
            device_index=gpu_idx,
            config_path=DEFAULT_CONFIG_PATH,
            resolved_models_path=DEFAULT_RESOLVED_PATH,
            load_immediately=True,
        )
        if vlm.adapter_audit is not None:
            adapter_audits[group] = vlm.adapter_audit
            write_json_atomic(adapter_audit_path, adapter_audits)
            lm = vlm.adapter_audit["live_model"]
            print(
                f"[GEN:{group}] Adapter fidelity VERIFIED: "
                f"total_tensors={lm['total_active_lora_tensors']} "
                f"(llm={lm['llm_active_lora_tensors']}, aligner={lm['aligner_active_lora_tensors']}), "
                f"aligner_base={lm['aligner_base_layer_classes']} {lm['aligner_base_layer_dtypes']}",
                flush=True,
            )

        try:
            refine_items: List[Tuple[Dict[str, Any], List[Dict[str, Any]]]] = []
            for task in missing:
                tid = str(task["task_id"])
                g0_rec = gen_map[(tid, "G0")]
                v1_code = str(g0_rec.get("code_js") or "")
                g0_probe = g0_rec["probe_report"]
                if uses_image:
                    msgs = build_g3_g4_g5_messages(
                        str(task["brief"]),
                        v1_code,
                        g0_probe,
                        image_path=str(g0_diag_path_map[tid]),
                    )
                else:
                    msgs = build_g_novis_messages(
                        str(task["brief"]),
                        v1_code,
                        g0_probe,
                    )
                refine_items.append((task, msgs))

            def _on_refine_done(task: Dict[str, Any], res: Dict[str, Any]) -> None:
                tid = str(task["task_id"])
                g0_rec = gen_map[(tid, "G0")]
                v1_code = str(g0_rec.get("code_js") or "")
                v1_sha = str(g0_rec["code_sha256"])
                img_path = g0_diag_path_map[tid] if uses_image else None
                img_sha = g0_diag_sha_map[tid] if uses_image else None

                vis_obs, edit_plan, code_js = parse_model_output(res["text"])
                code_sha = sha256_text(code_js)
                edit_dist = normalized_edit_distance(v1_code, code_js)
                rec = {
                    "task_id": tid,
                    "domain": str(task["domain"]),
                    "title": str(task.get("title", "")),
                    "group": group,
                    "model_id": student_model,
                    "quant_bits": quant_bits,
                    "adapter_path": str(adapter_dir) if adapter_dir else None,
                    "v1_source_sha256": v1_sha,
                    "input_image_path": str(img_path) if img_path else None,
                    "input_image_sha256": img_sha,
                    "raw_output": res["text"],
                    "visual_observation": vis_obs,
                    "edit_plan": edit_plan,
                    "code_js": code_js,
                    "code_sha256": code_sha,
                    "edit_distance_from_v1": edit_dist,
                    "prompt_tokens": int(res["prompt_tokens"]),
                    "completion_tokens": int(res["completion_tokens"]),
                    "total_tokens": int(res["prompt_tokens"]) + int(res["completion_tokens"]),
                    "latency_s": float(res["latency_s"]),
                    "batch_size": int(res.get("batch_size", 1)),
                    "timestamp_utc": utc_now_iso(),
                    "render_dir": str((renders_root / f"{tid}_{group}").resolve()),
                    "probe_report": None,
                }
                gen_map[(tid, group)] = rec
                append_jsonl_locked(generations_path, rec)

            _run_batched_group_generation(
                vlm,
                refine_items,
                group_label=group,
                batch_size=grp_bs,
                temperature=temperature,
                top_p=top_p,
                max_new_tokens=refine_max_new_tokens,
                expect_image_per_sample=uses_image,
                base_seed=base_seed + seed_offset,
                on_batch_done=_on_refine_done,
            )
        finally:
            vlm.unload()
            del vlm
            _release_gpu_memory()

    _save_generations_compacted(generations_path, tasks, gen_map)
    if adapter_audits:
        write_json_atomic(adapter_audit_path, adapter_audits)
    return gen_map, adapter_audits


# ---------------------------------------------------------------------------
# Bidirectional Main Judge Stage (Qwen3-VL-32B-Instruct via SiliconFlowClient)
# ---------------------------------------------------------------------------

def run_main_judge_stage(
    tasks: Sequence[Dict[str, Any]],
    gen_map: Dict[Tuple[str, str], Dict[str, Any]],
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    eval_dir: Path,
    *,
    judge_workers: Optional[int] = None,
    pairs: Sequence[Tuple[str, str, str]] = MAIN_JUDGE_PAIRS,
) -> Dict[Tuple[str, str, str], Dict[str, Any]]:
    """Run bidirectional AB+BA main visual judging (5 pairs x 30 x 2 = 300 calls)."""
    judge_path = eval_dir / "judge_main.jsonl"
    judge_model = str((resolved.get("api") or {}).get("main_judge_model") or "Qwen/Qwen3-VL-32B-Instruct")

    judge_map: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    for row in read_jsonl(judge_path):
        k = (str(row.get("pair_name", "")), str(row.get("task_id", "")), str(row.get("order", "")))
        if all(k):
            judge_map[k] = row

    pending: List[Tuple[str, str, str, Dict[str, Any], str]] = []
    for pair_name, left_grp, right_grp in pairs:
        for task in tasks:
            tid = str(task["task_id"])
            for order in ("AB", "BA"):
                existing = judge_map.get((pair_name, tid, order))
                if existing and existing.get("winner_mapped") in {"left", "right", "TIE"}:
                    continue
                pending.append((pair_name, left_grp, right_grp, task, order))

    if not pending:
        print(f"[JUDGE] All {len(pairs) * len(tasks) * 2} bidirectional judgments already cached.", flush=True)
        return judge_map

    # Verify all required rendered images exist before opening API client
    for pair_name, left_grp, right_grp, task, _order in pending:
        tid = str(task["task_id"])
        for grp in (left_grp, right_grp):
            rec = gen_map.get((tid, grp))
            if rec is None:
                raise RuntimeError(f"Missing generation for ({tid}, {grp}) required by judge pair {pair_name}")
            rdir = Path(str(rec.get("render_dir") or (eval_dir / "renders" / f"{tid}_{grp}")))
            for fn in ("clean_hero.png", "diag_4view.png"):
                if not (rdir / fn).is_file():
                    raise FileNotFoundError(f"Missing rendered image {rdir / fn} required for judging!")

    client = SiliconFlowClient(
        config_path=DEFAULT_CONFIG_PATH,
        resolved_models_path=DEFAULT_RESOLVED_PATH,
    )
    workers = int(judge_workers if judge_workers is not None else client.recommended_workers)
    workers = max(2, min(4, workers))

    print(
        f"[JUDGE] Running {len(pending)} calls on {judge_model} "
        f"(workers={workers}, current_cost=¥{client.cumulative_cost_rmb:.4f}/{client.budget_limit_rmb:.2f})...",
        flush=True,
    )

    write_lock = threading.Lock()
    stop_event = threading.Event()
    fatal_exc: List[BaseException] = []

    def _run_one(item: Tuple[str, str, str, Dict[str, Any], str]) -> Dict[str, Any]:
        pair_name, left_grp, right_grp, task, order = item
        tid = str(task["task_id"])
        if stop_event.is_set():
            raise RuntimeError("Judge stopped due to earlier fatal error")

        left_dir = Path(str(gen_map[(tid, left_grp)]["render_dir"]))
        right_dir = Path(str(gen_map[(tid, right_grp)]["render_dir"]))
        if order == "AB":
            img_paths = [
                left_dir / "clean_hero.png",
                left_dir / "diag_4view.png",
                right_dir / "clean_hero.png",
                right_dir / "diag_4view.png",
            ]
        else:
            img_paths = [
                right_dir / "clean_hero.png",
                right_dir / "diag_4view.png",
                left_dir / "clean_hero.png",
                left_dir / "diag_4view.png",
            ]

        user_prompt = build_judge_prompt(str(task["brief"]))
        messages = [
            {"role": "system", "content": SYSTEM_JUDGE},
            {"role": "user", "content": build_multimodal_user_content(user_prompt, image_paths=img_paths)},
        ]
        call_key = f"eval_main_{pair_name}_{tid}_{order}"

        res = client.chat_completion(
            model=judge_model,
            messages=messages,
            phase="eval_main_judge",
            call_key=call_key,
            temperature=0.0,
            max_tokens=512,
            enable_thinking=False,
        )
        winner_raw, reason = parse_judge_json(res["content"])
        prompt_tokens = int(res["prompt_tokens"])
        completion_tokens = int(res["completion_tokens"])
        latency_s = float(res["latency_s"])
        raw_content = str(res["content"])

        if winner_raw == "INVALID":
            retry_res = client.chat_completion(
                model=judge_model,
                messages=messages
                + [
                    {"role": "assistant", "content": raw_content or "(empty)"},
                    {
                        "role": "user",
                        "content": 'Return ONLY valid raw JSON with keys "winner" ("A"|"B"|"TIE") and "reason".',
                    },
                ],
                phase="eval_main_judge",
                call_key=f"{call_key}_jsonretry",
                temperature=0.0,
                max_tokens=256,
                enable_thinking=False,
            )
            winner_raw, reason = parse_judge_json(retry_res["content"])
            prompt_tokens += int(retry_res["prompt_tokens"])
            completion_tokens += int(retry_res["completion_tokens"])
            latency_s += float(retry_res["latency_s"])
            raw_content = str(retry_res["content"])

        winner_mapped = map_judge_winner(winner_raw, order)
        rec = {
            "pair_name": pair_name,
            "task_id": tid,
            "domain": str(task["domain"]),
            "order": order,
            "model": judge_model,
            "left_group": left_grp,
            "right_group": right_grp,
            "winner_raw": winner_raw,
            "winner_mapped": winner_mapped,
            "reason": reason,
            "raw_content": raw_content,
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "latency_s": round(latency_s, 4),
            "timestamp_utc": utc_now_iso(),
        }
        append_jsonl_locked(judge_path, rec, lock=write_lock)
        return rec

    completed = 0
    t0 = time.monotonic()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {pool.submit(_run_one, item): item for item in pending}
        for fut in as_completed(futs):
            item = futs[fut]
            try:
                rec = fut.result()
                judge_map[(rec["pair_name"], rec["task_id"], rec["order"])] = rec
                completed += 1
                if completed % 20 == 0 or completed == len(pending):
                    print(
                        f"[JUDGE] {completed}/{len(pending)} done | "
                        f"last={rec['pair_name']}/{rec['task_id']}/{rec['order']}->{rec['winner_mapped']} | "
                        f"cum_cost=¥{client.cumulative_cost_rmb:.4f}",
                        flush=True,
                    )
            except (SiliconFlowAuthError, SiliconFlowBudgetExceededError, SiliconFlowCircuitBreakerError) as exc:
                stop_event.set()
                fatal_exc.append(exc)
            except Exception as exc:
                pair_name, left_grp, right_grp, task, order = item
                tid = str(task["task_id"])
                print(f"[JUDGE:ERR] {pair_name}/{tid}/{order}: {exc}", flush=True)
                err_rec = {
                    "pair_name": pair_name,
                    "task_id": tid,
                    "domain": str(task["domain"]),
                    "order": order,
                    "model": judge_model,
                    "left_group": left_grp,
                    "right_group": right_grp,
                    "winner_raw": "INVALID",
                    "winner_mapped": "INVALID",
                    "reason": f"api_error: {str(exc)[:300]}",
                    "raw_content": "",
                    "prompt_tokens": 0,
                    "completion_tokens": 0,
                    "latency_s": 0.0,
                    "timestamp_utc": utc_now_iso(),
                }
                append_jsonl_locked(judge_path, err_rec, lock=write_lock)
                judge_map[(pair_name, tid, order)] = err_rec

    if fatal_exc:
        raise fatal_exc[0]

    # Compact judge_main.jsonl deterministically
    ordered_judges: List[Dict[str, Any]] = []
    for pair_name, _lg, _rg in pairs:
        for task in tasks:
            tid = str(task["task_id"])
            for order in ("AB", "BA"):
                rec = judge_map.get((pair_name, tid, order))
                if rec is not None:
                    ordered_judges.append(rec)
    write_jsonl_atomic(judge_path, ordered_judges)
    print(
        f"[JUDGE] Finished {completed} calls in {time.monotonic() - t0:.1f}s | "
        f"cum_cost=¥{client.cumulative_cost_rmb:.4f}",
        flush=True,
    )
    return judge_map


# ---------------------------------------------------------------------------
# Pure Statistical & Aggregation Engine (Tested Thoroughly in --dry-run)
# ---------------------------------------------------------------------------

def compute_cohens_kappa(labels_a: Sequence[str], labels_b: Sequence[str]) -> Dict[str, Any]:
    """Compute exact inter-rater agreement rate and Cohen's kappa over aligned categorical labels."""
    if len(labels_a) != len(labels_b):
        raise ValueError(f"Label sequences must have equal length: {len(labels_a)} vs {len(labels_b)}")
    n = len(labels_a)
    if n == 0:
        return {"n": 0, "agreement_rate": None, "cohens_kappa": None}
    cats = sorted(set(labels_a) | set(labels_b))
    po = sum(1 for a, b in zip(labels_a, labels_b) if a == b) / n
    pe = sum((labels_a.count(c) / n) * (labels_b.count(c) / n) for c in cats)
    if abs(1.0 - pe) < 1e-12:
        kappa = 1.0 if abs(po - 1.0) < 1e-12 else 0.0
    else:
        kappa = (po - pe) / (1.0 - pe)
    return {
        "n": n,
        "agreement_rate": round(po, 4),
        "chance_agreement_pe": round(pe, 4),
        "cohens_kappa": round(float(kappa), 4),
    }


def resolve_bidirectional_verdict(ab_mapped: str, ba_mapped: str) -> str:
    """Resolve AB + BA mapped verdicts into canonical pair outcome.

    Returns one of: 'left_win', 'right_win', 'tie', 'swap_disagree', 'invalid'.
    """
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


def aggregate_pair_judgments(
    pair_name: str,
    left_group: str,
    right_group: str,
    task_ids: Sequence[str],
    per_task_verdicts: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    """Aggregate bidirectional verdicts with Swap-Disagree strictly retained in denominator N."""
    total_n = len(task_ids)
    left_wins = 0
    right_wins = 0
    ties = 0
    swap_disagree = 0
    invalid = 0

    raw_a_picks = 0
    raw_b_picks = 0
    raw_tie_picks = 0
    raw_valid_calls = 0

    for tid in task_ids:
        entry = per_task_verdicts.get(tid) or {}
        verdict = entry.get("verdict", "invalid")
        if verdict == "left_win":
            left_wins += 1
        elif verdict == "right_win":
            right_wins += 1
        elif verdict == "tie":
            ties += 1
        elif verdict == "swap_disagree":
            swap_disagree += 1
        else:
            invalid += 1

        for raw_key in ("ab_winner_raw", "ba_winner_raw"):
            rw = entry.get(raw_key)
            if rw == "A":
                raw_a_picks += 1
                raw_valid_calls += 1
            elif rw == "B":
                raw_b_picks += 1
                raw_valid_calls += 1
            elif rw == "TIE":
                raw_tie_picks += 1
                raw_valid_calls += 1

    assert left_wins + right_wins + ties + swap_disagree + invalid == total_n

    decisive_n = left_wins + right_wins
    valid_pairs = total_n - invalid
    consistent_pairs = left_wins + right_wins + ties

    if decisive_n > 0:
        p_val = float(scipy_stats.binomtest(left_wins, decisive_n, 0.5, alternative="two-sided").pvalue)
        decisive_win_rate: Optional[float] = round(left_wins / decisive_n, 4)
    else:
        p_val = 1.0
        decisive_win_rate = None

    if decisive_n > 0 and p_val < 0.05:
        sig_dir = "left" if left_wins > right_wins else ("right" if right_wins > left_wins else "none")
    else:
        sig_dir = "none"

    return {
        "pair_name": pair_name,
        "left_group": left_group,
        "right_group": right_group,
        "total_n": total_n,
        "left_wins": left_wins,
        "right_wins": right_wins,
        "ties": ties,
        "swap_disagree": swap_disagree,
        "invalid": invalid,
        "decisive_n": decisive_n,
        "consistent_win_rate": round(left_wins / total_n, 4) if total_n > 0 else 0.0,
        "consistent_loss_rate": round(right_wins / total_n, 4) if total_n > 0 else 0.0,
        "tie_rate": round(ties / total_n, 4) if total_n > 0 else 0.0,
        "swap_disagree_rate": round(swap_disagree / total_n, 4) if total_n > 0 else 0.0,
        "order_consistency_rate": round(consistent_pairs / valid_pairs, 4) if valid_pairs > 0 else None,
        "decisive_win_rate": decisive_win_rate,
        "p_value": round(p_val, 6),
        "statistically_significant_05": bool(sig_dir == "left"),
        "significant_direction": sig_dir,
        "position_bias": {
            "raw_a_picks": raw_a_picks,
            "raw_b_picks": raw_b_picks,
            "raw_tie_picks": raw_tie_picks,
            "raw_valid_calls": raw_valid_calls,
            "a_pick_share_of_decisive": (
                round(raw_a_picks / (raw_a_picks + raw_b_picks), 4)
                if (raw_a_picks + raw_b_picks) > 0
                else None
            ),
        },
    }


def _safe_mean(vals: Sequence[float]) -> Optional[float]:
    if not vals:
        return None
    return round(float(sum(vals) / len(vals)), 2)


def _safe_std(vals: Sequence[float]) -> Optional[float]:
    if not vals:
        return None
    if len(vals) == 1:
        return 0.0
    return round(float(statistics.stdev(vals)), 2)


def _safe_median(vals: Sequence[float]) -> Optional[float]:
    if not vals:
        return None
    return round(float(statistics.median(vals)), 2)


def build_eval_summary(
    tasks: Sequence[Dict[str, Any]],
    gen_map: Dict[Tuple[str, str], Dict[str, Any]],
    judge_map: Dict[Tuple[str, str, str], Dict[str, Any]],
    *,
    resolved: Optional[Dict[str, Any]] = None,
    adapter_audits: Optional[Dict[str, Any]] = None,
    pairs: Sequence[Tuple[str, str, str]] = MAIN_JUDGE_PAIRS,
) -> Dict[str, Any]:
    """Compute complete structured eval_summary.json across G0, G3, G_novis, G4, and G4+Guard."""
    task_ids = [str(t["task_id"]) for t in tasks]
    total_n = len(task_ids)
    task_by_id = {str(t["task_id"]): t for t in tasks}

    # 1. Verify Shared-Draft Pairing Integrity
    v1_match_counts: Dict[str, int] = {g: 0 for g in ("G3", "G_novis", "G4")}
    img_match_counts: Dict[str, int] = {g: 0 for g in ("G3", "G4")}
    novis_zero_img_count = 0
    pairing_mismatches: List[str] = []

    for tid in task_ids:
        g0 = gen_map.get((tid, "G0"))
        if not g0:
            pairing_mismatches.append(f"{tid}: missing G0")
            continue
        g0_sha = g0.get("code_sha256")
        g0_rdir = Path(str(g0.get("render_dir") or ""))
        g0_diag_p = g0_rdir / "diag_4view.png"
        g0_diag_sha = sha256_file(g0_diag_p) if g0_diag_p.is_file() else None

        for grp in ("G3", "G_novis", "G4"):
            rec = gen_map.get((tid, grp))
            if not rec:
                pairing_mismatches.append(f"{tid}: missing {grp}")
                continue
            if rec.get("v1_source_sha256") == g0_sha and g0_sha:
                v1_match_counts[grp] += 1
            else:
                pairing_mismatches.append(f"{tid}/{grp}: v1_source_sha256 mismatch")

            if grp in ("G3", "G4"):
                if g0_diag_sha is not None:
                    if rec.get("input_image_sha256") == g0_diag_sha:
                        img_match_counts[grp] += 1
                    else:
                        pairing_mismatches.append(f"{tid}/{grp}: input_image_sha256 mismatch")
                elif rec.get("input_image_sha256"):
                    img_match_counts[grp] += 1
            elif grp == "G_novis":
                if rec.get("input_image_path") is None and rec.get("input_image_sha256") is None:
                    novis_zero_img_count += 1
                else:
                    pairing_mismatches.append(f"{tid}/G_novis: non-null image input!")

    shared_draft_integrity = {
        "total_tasks": total_n,
        "all_verified": len(pairing_mismatches) == 0,
        "v1_source_sha256_matched": v1_match_counts,
        "diag_4view_sha256_matched": img_match_counts,
        "novis_zero_image_verified": novis_zero_img_count,
        "mismatches": pairing_mismatches[:20],
    }

    # 2. Build Deterministic G4+Guard Virtual Records (Zero Extra Inference / API Cost)
    guard_records: Dict[str, Dict[str, Any]] = {}
    guard_fallback_tasks: List[str] = []
    for tid in task_ids:
        g0 = gen_map.get((tid, "G0")) or {}
        g4 = gen_map.get((tid, "G4")) or {}
        g4_probe = g4.get("probe_report")
        if is_runnable(g4_probe):
            selected = dict(g4)
            selected["group"] = "G4+Guard"
            selected["guard_selected_group"] = "G4"
            selected["guard_fallback_triggered"] = False
            guard_records[tid] = selected
        else:
            guard_fallback_tasks.append(tid)
            selected = dict(g0)
            selected["group"] = "G4+Guard"
            selected["guard_selected_group"] = "G0"
            selected["guard_fallback_triggered"] = True
            # End-to-end compute still paid G4's inference attempt before deterministic fallback!
            selected["prompt_tokens"] = int(g4.get("prompt_tokens", 0))
            selected["completion_tokens"] = int(g4.get("completion_tokens", 0))
            selected["total_tokens"] = int(g4.get("total_tokens", 0))
            selected["latency_s"] = float(g4.get("latency_s", 0.0))
            selected["edit_distance_from_v1"] = 0.0
            guard_records[tid] = selected

    def _get_rec(tid: str, grp: str) -> Dict[str, Any]:
        if grp == "G4+Guard":
            return guard_records[tid]
        return gen_map.get((tid, grp)) or {}

    # 3. Resolve Per-Task Pairwise Bidirectional Verdicts (5 Core Pairs + Derived G4+Guard_vs_G0)
    pair_task_verdicts: Dict[str, Dict[str, Dict[str, Any]]] = {}
    pair_summaries: Dict[str, Dict[str, Any]] = {}

    for pair_name, left_grp, right_grp in pairs:
        per_task: Dict[str, Dict[str, Any]] = {}
        for tid in task_ids:
            ab = judge_map.get((pair_name, tid, "AB")) or {}
            ba = judge_map.get((pair_name, tid, "BA")) or {}
            ab_m = str(ab.get("winner_mapped", "INVALID"))
            ba_m = str(ba.get("winner_mapped", "INVALID"))
            verdict = resolve_bidirectional_verdict(ab_m, ba_m)
            per_task[tid] = {
                "verdict": verdict,
                "ab_winner_raw": ab.get("winner_raw", "INVALID"),
                "ab_winner_mapped": ab_m,
                "ab_reason": ab.get("reason", ""),
                "ba_winner_raw": ba.get("winner_raw", "INVALID"),
                "ba_winner_mapped": ba_m,
                "ba_reason": ba.get("reason", ""),
            }
        pair_task_verdicts[pair_name] = per_task
        pair_summaries[pair_name] = aggregate_pair_judgments(
            pair_name, left_grp, right_grp, task_ids, per_task
        )

    # Derived zero-cost G4+Guard vs G0 verdicts
    guard_vs_g0_per_task: Dict[str, Dict[str, Any]] = {}
    for tid in task_ids:
        if guard_records[tid]["guard_fallback_triggered"]:
            guard_vs_g0_per_task[tid] = {
                "verdict": "tie",
                "ab_winner_raw": "TIE",
                "ab_winner_mapped": "TIE",
                "ab_reason": "Deterministic Guard fell back to G0 (identical to G0 -> TIE).",
                "ba_winner_raw": "TIE",
                "ba_winner_mapped": "TIE",
                "ba_reason": "Deterministic Guard fell back to G0 (identical to G0 -> TIE).",
            }
        else:
            guard_vs_g0_per_task[tid] = dict((pair_task_verdicts.get("G4_vs_G0") or {}).get(tid) or {
                "verdict": "invalid",
                "ab_winner_raw": "INVALID",
                "ab_winner_mapped": "INVALID",
                "ab_reason": "",
                "ba_winner_raw": "INVALID",
                "ba_winner_mapped": "INVALID",
                "ba_reason": "",
            })
    pair_task_verdicts["G4+Guard_vs_G0"] = guard_vs_g0_per_task
    pair_summaries["G4+Guard_vs_G0"] = aggregate_pair_judgments(
        "G4+Guard_vs_G0", "G4+Guard", "G0", task_ids, guard_vs_g0_per_task
    )

    # 4. Aggregate Group Metrics (Global, 5-Dim Breakdown, 6-Domain, Tokens, Recovery & Regression)
    g0_runnable_map = {tid: is_runnable(_get_rec(tid, "G0").get("probe_report")) for tid in task_ids}
    g0_score_map = {
        tid: float((_get_rec(tid, "G0").get("probe_report") or {}).get("probe_score", 0.0))
        for tid in task_ids
    }
    g0_crashed_ids = [tid for tid in task_ids if not g0_runnable_map[tid]]

    group_metrics: Dict[str, Dict[str, Any]] = {}
    for grp in ALL_REPORTED_GROUPS:
        exec_ok_n = 0
        non_blank_n = 0
        no_nan_n = 0
        timed_out_n = 0
        runnable_n = 0

        scores_all: List[float] = []
        scores_runnable: List[float] = []
        deltas_vs_g0: List[float] = []
        edit_dists: List[float] = []

        bd_all: Dict[str, List[float]] = {d: [] for d in SCORE_DIMENSIONS}
        bd_runnable: Dict[str, List[float]] = {d: [] for d in SCORE_DIMENSIONS}

        float_counts_run: List[int] = []
        sunk_counts_run: List[int] = []
        clip_counts_run: List[int] = []
        ui_resp_counts_run: List[int] = []
        ui_total_counts_run: List[int] = []
        mesh_counts_run: List[int] = []

        step_prompt_toks: List[int] = []
        step_comp_toks: List[int] = []
        step_total_toks: List[int] = []
        e2e_prompt_toks: List[int] = []
        e2e_comp_toks: List[int] = []
        e2e_total_toks: List[int] = []
        step_lats: List[float] = []
        e2e_lats: List[float] = []

        has_obs_n = 0
        has_plan_n = 0
        has_build_scene_n = 0

        exec_reg_tasks: List[str] = []
        judge_reg_tasks: List[str] = []
        probe_reg_gt2_tasks: List[str] = []
        recovered_tasks: List[str] = []

        per_domain_buckets: Dict[str, List[str]] = defaultdict(list)

        for tid in task_ids:
            task = task_by_id[tid]
            dom = str(task["domain"])
            per_domain_buckets[dom].append(tid)

            rec = _get_rec(tid, grp)
            g0_rec = _get_rec(tid, "G0")
            probe = rec.get("probe_report") or {}

            ex = bool(probe.get("exec_ok", False))
            nb = bool(probe.get("non_blank_ok", False))
            hn = bool(probe.get("has_nan", False))
            to = bool(probe.get("timed_out", False))
            run_ok = is_runnable(probe)

            if ex:
                exec_ok_n += 1
            if nb:
                non_blank_n += 1
            if not hn:
                no_nan_n += 1
            if to:
                timed_out_n += 1
            if run_ok:
                runnable_n += 1

            sc = float(probe.get("probe_score", 0.0))
            scores_all.append(sc)
            deltas_vs_g0.append(sc - g0_score_map[tid])

            bd = probe.get("score_breakdown") or {}
            for d in SCORE_DIMENSIONS:
                val = float(bd.get(d, 0.0))
                bd_all[d].append(val)
                if run_ok:
                    bd_runnable[d].append(val)

            if run_ok:
                scores_runnable.append(sc)
                float_counts_run.append(len(probe.get("floating_groups") or []))
                sunk_counts_run.append(len(probe.get("sunken_groups") or []))
                clip_counts_run.append(len(probe.get("clipping_pairs") or []))
                ui_resp_counts_run.append(int(probe.get("ui_controls_responsive", 0)))
                ui_total_counts_run.append(int(probe.get("ui_controls_count", 0)))
                mesh_counts_run.append(int(probe.get("mesh_count", 0)))

            if grp != "G0":
                edit_dists.append(float(rec.get("edit_distance_from_v1", 0.0)))
                if (not g0_runnable_map[tid]) and run_ok:
                    recovered_tasks.append(tid)
                if g0_runnable_map[tid] and (not run_ok):
                    exec_reg_tasks.append(tid)
                pair_vs_g0 = pair_task_verdicts.get(f"{grp}_vs_G0") or {}
                if (pair_vs_g0.get(tid) or {}).get("verdict") == "right_win":
                    judge_reg_tasks.append(tid)
                if sc < g0_score_map[tid] - 2.0:
                    probe_reg_gt2_tasks.append(tid)

            pt = int(rec.get("prompt_tokens", 0))
            ct = int(rec.get("completion_tokens", 0))
            tt = int(rec.get("total_tokens", pt + ct))
            lat = float(rec.get("latency_s", 0.0))
            step_prompt_toks.append(pt)
            step_comp_toks.append(ct)
            step_total_toks.append(tt)
            step_lats.append(lat)

            if grp == "G0":
                e2e_prompt_toks.append(pt)
                e2e_comp_toks.append(ct)
                e2e_total_toks.append(tt)
                e2e_lats.append(lat)
            else:
                g0_pt = int(g0_rec.get("prompt_tokens", 0))
                g0_ct = int(g0_rec.get("completion_tokens", 0))
                g0_tt = int(g0_rec.get("total_tokens", g0_pt + g0_ct))
                g0_lat = float(g0_rec.get("latency_s", 0.0))
                e2e_prompt_toks.append(g0_pt + pt)
                e2e_comp_toks.append(g0_ct + ct)
                e2e_total_toks.append(g0_tt + tt)
                e2e_lats.append(g0_lat + lat)

            if len(str(rec.get("visual_observation") or "").strip()) >= 15:
                has_obs_n += 1
            if len(str(rec.get("edit_plan") or "").strip()) >= 10:
                has_plan_n += 1
            if "buildScene" in str(rec.get("code_js") or ""):
                has_build_scene_n += 1

        total_reg_tasks = sorted(set(exec_reg_tasks) | set(judge_reg_tasks))

        # Per-domain breakdown
        per_domain_summary: Dict[str, Dict[str, Any]] = {}
        for dom in DOMAINS:
            dom_tids = per_domain_buckets.get(dom) or []
            if not dom_tids:
                continue
            dom_exec = sum(1 for tid in dom_tids if bool((_get_rec(tid, grp).get("probe_report") or {}).get("exec_ok", False)))
            dom_nb = sum(1 for tid in dom_tids if bool((_get_rec(tid, grp).get("probe_report") or {}).get("non_blank_ok", False)))
            dom_run_tids = [tid for tid in dom_tids if is_runnable(_get_rec(tid, grp).get("probe_report"))]
            dom_scores_all = [float((_get_rec(tid, grp).get("probe_report") or {}).get("probe_score", 0.0)) for tid in dom_tids]
            dom_scores_run = [float((_get_rec(tid, grp).get("probe_report") or {}).get("probe_score", 0.0)) for tid in dom_run_tids]
            dom_deltas = [
                float((_get_rec(tid, grp).get("probe_report") or {}).get("probe_score", 0.0)) - g0_score_map[tid]
                for tid in dom_tids
            ]
            per_domain_summary[dom] = {
                "n": len(dom_tids),
                "exec_at_1": round(dom_exec / len(dom_tids), 4),
                "non_blank_at_1": round(dom_nb / len(dom_tids), 4),
                "runnable_count": len(dom_run_tids),
                "runnable_rate": round(len(dom_run_tids) / len(dom_tids), 4),
                "probe_score_mean_all": _safe_mean(dom_scores_all),
                "probe_score_mean_runnable": _safe_mean(dom_scores_run),
                "probe_delta_vs_g0_mean": _safe_mean(dom_deltas),
            }

        g0_crash_denom = len(g0_crashed_ids)
        group_metrics[grp] = {
            "group": grp,
            "n_tasks": total_n,
            "exec_ok_count": exec_ok_n,
            "exec_at_1": round(exec_ok_n / total_n, 4) if total_n > 0 else 0.0,
            "non_blank_ok_count": non_blank_n,
            "non_blank_at_1": round(non_blank_n / total_n, 4) if total_n > 0 else 0.0,
            "no_nan_count": no_nan_n,
            "timed_out_count": timed_out_n,
            "runnable_count": runnable_n,
            "runnable_rate": round(runnable_n / total_n, 4) if total_n > 0 else 0.0,
            "probe_score_mean_all": _safe_mean(scores_all),
            "probe_score_std_all": _safe_std(scores_all),
            "probe_score_median_all": _safe_median(scores_all),
            "probe_score_mean_runnable": _safe_mean(scores_runnable),
            "probe_delta_vs_g0_mean": _safe_mean(deltas_vs_g0),
            "score_breakdown_mean_all": {d: _safe_mean(bd_all[d]) for d in SCORE_DIMENSIONS},
            "score_breakdown_mean_runnable": {d: _safe_mean(bd_runnable[d]) for d in SCORE_DIMENSIONS},
            "spatial_stats_runnable": {
                "mean_meshes": _safe_mean([float(x) for x in mesh_counts_run]),
                "mean_floating_groups": _safe_mean([float(x) for x in float_counts_run]),
                "mean_sunken_groups": _safe_mean([float(x) for x in sunk_counts_run]),
                "mean_clipping_pairs": _safe_mean([float(x) for x in clip_counts_run]),
                "mean_ui_controls_count": _safe_mean([float(x) for x in ui_total_counts_run]),
                "mean_ui_controls_responsive": _safe_mean([float(x) for x in ui_resp_counts_run]),
                "zero_floating_rate_runnable": (
                    round(sum(1 for x in float_counts_run if x == 0) / len(float_counts_run), 4)
                    if float_counts_run else None
                ),
                "zero_clipping_rate_runnable": (
                    round(sum(1 for x in clip_counts_run if x == 0) / len(clip_counts_run), 4)
                    if clip_counts_run else None
                ),
            },
            "crash_recovery": {
                "recovered_count": len(recovered_tasks) if grp != "G0" else None,
                "g0_not_runnable_count": g0_crash_denom,
                "crash_recovery_rate": (
                    round(len(recovered_tasks) / g0_crash_denom, 4)
                    if (grp != "G0" and g0_crash_denom > 0)
                    else None
                ),
                "recovered_task_ids": recovered_tasks if grp != "G0" else [],
            },
            "regression_vs_g0": {
                "total_regression_count": len(total_reg_tasks) if grp != "G0" else 0,
                "regression_rate": (
                    round(len(total_reg_tasks) / total_n, 4) if (grp != "G0" and total_n > 0) else 0.0
                ),
                "exec_regression_count": len(exec_reg_tasks) if grp != "G0" else 0,
                "exec_regression_rate": (
                    round(len(exec_reg_tasks) / total_n, 4) if (grp != "G0" and total_n > 0) else 0.0
                ),
                "judge_regression_count": len(judge_reg_tasks) if grp != "G0" else 0,
                "judge_regression_rate": (
                    round(len(judge_reg_tasks) / total_n, 4) if (grp != "G0" and total_n > 0) else 0.0
                ),
                "probe_regression_gt2_count": len(probe_reg_gt2_tasks) if grp != "G0" else 0,
                "exec_regression_tasks": exec_reg_tasks,
                "judge_regression_tasks": judge_reg_tasks,
                "total_regression_tasks": total_reg_tasks,
            },
            "token_budget": {
                "step_prompt_tokens_mean": _safe_mean([float(x) for x in step_prompt_toks]),
                "step_completion_tokens_mean": _safe_mean([float(x) for x in step_comp_toks]),
                "step_total_tokens_mean": _safe_mean([float(x) for x in step_total_toks]),
                "end_to_end_prompt_tokens_mean": _safe_mean([float(x) for x in e2e_prompt_toks]),
                "end_to_end_completion_tokens_mean": _safe_mean([float(x) for x in e2e_comp_toks]),
                "end_to_end_total_tokens_mean": _safe_mean([float(x) for x in e2e_total_toks]),
                "step_latency_s_mean": _safe_mean(step_lats),
                "end_to_end_latency_s_mean": _safe_mean(e2e_lats),
            },
            "edit_distance_from_v1_mean": round(float(sum(edit_dists) / len(edit_dists)), 4) if edit_dists else 0.0,
            "format_compliance": {
                "has_visual_observation_count": has_obs_n,
                "has_edit_plan_count": has_plan_n,
                "has_build_scene_count": has_build_scene_n,
            },
            "per_domain": per_domain_summary,
        }
        if grp == "G4+Guard":
            group_metrics[grp]["guard_fallback_count"] = len(guard_fallback_tasks)
            group_metrics[grp]["guard_fallback_task_ids"] = guard_fallback_tasks

    # 5. Per-Task Comparison Table (for Report Case Selection & Interactive Gallery)
    per_task_rows: List[Dict[str, Any]] = []
    for tid in task_ids:
        task = task_by_id[tid]
        group_entries: Dict[str, Any] = {}
        for grp in CORE_GROUPS:
            rec = _get_rec(tid, grp)
            probe = rec.get("probe_report") or {}
            group_entries[grp] = {
                "exec_ok": bool(probe.get("exec_ok", False)),
                "non_blank_ok": bool(probe.get("non_blank_ok", False)),
                "has_nan": bool(probe.get("has_nan", False)),
                "timed_out": bool(probe.get("timed_out", False)),
                "runnable": is_runnable(probe),
                "probe_score": round(float(probe.get("probe_score", 0.0)), 2),
                "score_breakdown": probe.get("score_breakdown") or {d: 0.0 for d in SCORE_DIMENSIONS},
                "mesh_count": int(probe.get("mesh_count", 0)),
                "triangle_count": int(probe.get("triangle_count", 0)),
                "floating_count": len(probe.get("floating_groups") or []),
                "sunken_count": len(probe.get("sunken_groups") or []),
                "clipping_count": len(probe.get("clipping_pairs") or []),
                "ui_controls_count": int(probe.get("ui_controls_count", 0)),
                "ui_controls_responsive": int(probe.get("ui_controls_responsive", 0)),
                "page_errors": list(probe.get("page_errors") or [])[:3],
                "prompt_tokens": int(rec.get("prompt_tokens", 0)),
                "completion_tokens": int(rec.get("completion_tokens", 0)),
                "total_tokens": int(rec.get("total_tokens", 0)),
                "latency_s": float(rec.get("latency_s", 0.0)),
                "edit_distance_from_v1": float(rec.get("edit_distance_from_v1", 0.0)),
                "visual_observation": str(rec.get("visual_observation") or ""),
                "edit_plan": str(rec.get("edit_plan") or ""),
                "render_dir": str(rec.get("render_dir") or ""),
                "code_sha256": str(rec.get("code_sha256") or ""),
                "v1_source_sha256": str(rec.get("v1_source_sha256") or ""),
                "input_image_path": rec.get("input_image_path"),
                "input_image_sha256": rec.get("input_image_sha256"),
            }

        s_g0 = group_entries["G0"]["probe_score"]
        s_g3 = group_entries["G3"]["probe_score"]
        s_nv = group_entries["G_novis"]["probe_score"]
        s_g4 = group_entries["G4"]["probe_score"]

        task_verdicts = {
            pname: pair_task_verdicts[pname][tid]
            for pname in list(pair_task_verdicts.keys())
        }

        g4_exec_reg = group_entries["G0"]["runnable"] and (not group_entries["G4"]["runnable"])
        g4_judge_reg = (task_verdicts.get("G4_vs_G0") or {}).get("verdict") == "right_win"

        per_task_rows.append({
            "task_id": tid,
            "domain": str(task["domain"]),
            "title": str(task.get("title", "")),
            "theme_slug": str(task.get("theme_slug", "")),
            "brief": str(task.get("brief", "")),
            "groups": group_entries,
            "deltas": {
                "g3_minus_g0": round(s_g3 - s_g0, 2),
                "g_novis_minus_g0": round(s_nv - s_g0, 2),
                "g4_minus_g0": round(s_g4 - s_g0, 2),
                "g4_minus_g_novis": round(s_g4 - s_nv, 2),
                "g4_minus_g3": round(s_g4 - s_g3, 2),
            },
            "flags": {
                "g0_crashed": not group_entries["G0"]["runnable"],
                "g4_crash_recovered": (not group_entries["G0"]["runnable"]) and group_entries["G4"]["runnable"],
                "g_novis_crash_recovered": (not group_entries["G0"]["runnable"]) and group_entries["G_novis"]["runnable"],
                "g3_crash_recovered": (not group_entries["G0"]["runnable"]) and group_entries["G3"]["runnable"],
                "g4_exec_regressed": g4_exec_reg,
                "g4_judge_regressed": g4_judge_reg,
                "g4_regressed": g4_exec_reg or g4_judge_reg,
                "g4_guard_fallback": bool(guard_records[tid]["guard_fallback_triggered"]),
            },
            "judge_verdicts": task_verdicts,
        })

    hw = (resolved or {}).get("hardware") or {}
    api_info = (resolved or {}).get("api") or {}

    return {
        "timestamp_utc": utc_now_iso(),
        "protocol": "streamlined_4_group_shared_draft_v2",
        "groups_evaluated": list(CORE_GROUPS),
        "derived_supplements": ["G4+Guard"],
        "n_test_tasks": total_n,
        "models": {
            "student_model": hw.get("student_model", "Qwen/Qwen3-VL-8B-Instruct"),
            "student_quant_bits": hw.get("quant_bits", 4),
            "teacher_model": api_info.get("teacher_model", "deepseek-ai/DeepSeek-V4.1-Flash"),
            "main_judge_model": api_info.get("main_judge_model", "Qwen/Qwen3-VL-32B-Instruct"),
            "cross_family_verified": bool(api_info.get("cross_family_verified", True)),
        },
        "shared_draft_integrity": shared_draft_integrity,
        "adapter_loading_audit": adapter_audits or {},
        "group_metrics": group_metrics,
        "pairwise_judgments": pair_summaries,
        "per_task_results": per_task_rows,
    }


# ---------------------------------------------------------------------------
# Zero-GPU Offline Dry-Run Unit Test Suite
# ---------------------------------------------------------------------------

def run_dry_run_tests(test_tasks_path: Path, config_path: Path, resolved_path: Path) -> int:
    """Comprehensive zero-GPU, zero-API unit test of all Phase 5 invariants."""
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    cfg = load_yaml(config_path)
    cache_env = configure_safe_cache_env(cfg)
    assert cache_env.get("HF_HOME") and not cache_env["HF_HOME"].startswith("~"), f"Unexpanded HF_HOME: {cache_env}"
    assert cache_env.get("MODELSCOPE_CACHE") and not cache_env["MODELSCOPE_CACHE"].startswith("~"), f"Unexpanded MODELSCOPE_CACHE: {cache_env}"

    # 1. Verify held-out test bank (30 tasks = 6 domains x 5 tasks)
    tasks = read_jsonl(test_tasks_path)
    assert len(tasks) == 30, f"Expected 30 test tasks, got {len(tasks)}"
    dom_counts = Counter(t["domain"] for t in tasks)
    for d in DOMAINS:
        assert dom_counts[d] == 5, f"Domain {d} expected 5 test tasks, got {dom_counts[d]}"

    # 2. Verify prompt builders & G_novis image isolation
    sample_task = tasks[0]
    sample_v1 = "export function buildScene(THREE, scene) { return {}; }"
    sample_probe = {"exec_ok": True, "non_blank_ok": True, "has_nan": False, "probe_score": 62.5}
    m_g0 = build_g0_messages(sample_task["brief"])
    m_g3 = build_g3_g4_g5_messages(sample_task["brief"], sample_v1, sample_probe, image_path="/tmp/fake_4view.png")
    m_nv = build_g_novis_messages(sample_task["brief"], sample_v1, sample_probe)
    assert len(m_g0) == 2 and m_g0[0]["role"] == "system"
    assert len(m_g3) == 4 and isinstance(m_g3[-1]["content"], list)
    assert m_g3[-1]["content"][0]["type"] == "image"
    assert len(m_nv) == 4 and isinstance(m_nv[-1]["content"], str)
    assert "<image>" not in json.dumps(m_nv)
    assert "<visual_observation>" not in json.dumps(m_nv)

    # 3. Verify Judge JSON Parser & Winner Mapper
    assert parse_judge_json('{"winner": "A", "reason": "Better grounding"}') == ("A", "Better grounding")
    assert parse_judge_json('```json\n{"winner": "TIE", "reason": "Equal"}\n```') == ("TIE", "Equal")
    assert parse_judge_json('Note: {"winner": "B", "reason": "No clipping"}') == ("B", "No clipping")
    assert parse_judge_json("garbage output")[0] == "INVALID"
    assert map_judge_winner("A", "AB") == "left"
    assert map_judge_winner("B", "AB") == "right"
    assert map_judge_winner("A", "BA") == "right"
    assert map_judge_winner("B", "BA") == "left"
    assert map_judge_winner("TIE", "BA") == "TIE"
    assert map_judge_winner("INVALID", "AB") == "INVALID"

    # 4. Verify Exact Binomial Test, Swap-Disagree Denominator N=30, Crash Recovery,
    #    Regression Rate (exec + judge deduplicated), and Deterministic G4+Guard!
    # Synthetic 30-task scenario:
    # - Tasks 0..9  (10 tasks): G0 CRASHED (0.0); G4 RECOVERS 8 of them (0..7 -> score 85, win G0),
    #                           G4 still fails on 8..9 (0.0, tie G0 -> Guard falls back to G0).
    # - Tasks 10..29 (20 tasks): G0 RUNNABLE (score 60.0):
    #   - 10..21 (12 tasks): G4 runnable (score 88.0), G4 wins AB+BA -> left_win
    #   - 22..23 (2 tasks):  G4 runnable (score 62.0), AB=left, BA=right -> swap_disagree!
    #   - 24..25 (2 tasks):  G4 runnable (score 60.0), AB=TIE, BA=TIE -> tie
    #   - 26..27 (2 tasks):  G4 runnable (score 52.0), G0 wins AB+BA -> judge_regression (right_win)
    #   - 28     (1 task):   G4 CRASHES (exec_ok=False) AND loses AB+BA -> BOTH exec_reg & judge_reg (must count ONCE!)
    #   - 29     (1 task):   G4 CRASHES (exec_ok=False), AB=right, BA=TIE -> exec_reg only (swap_disagree)
    # Expected for G4:
    # - Crash recovery: 8 / 10 = 0.80
    # - G4_vs_G0: left_wins=20 (8+12), right_wins=3 (26,27,28), ties=4 (8,9,24,25), swap_disagree=3 (22,23,29), invalid=0
    # - Total denominator = 30 -> consistent_win_rate = 20/30 = 0.6667
    # - decisive_n = 23 -> decisive_win_rate = 20/23 = 0.8696
    # - p_value = binomtest(20, 23, 0.5, two-sided) = 0.000488
    # - Regression vs G0: exec_reg = {28, 29} (2), judge_reg = {26, 27, 28} (3), union = {26, 27, 28, 29} (4) -> 4/30 = 0.1333!
    # Expected for G4+Guard:
    # - Fallback triggered on {8, 9, 28, 29} (4 tasks)
    # - Exec regressions = 0 (28, 29 recovered back to runnable G0!)
    # - Judge regressions = 2 ({26, 27}, since 28 became TIE via fallback!)
    # - G4+Guard_vs_G0: left_wins=20, right_wins=2, ties=6 (8,9,24,25,28,29), swap_disagree=2 (22,23), invalid=0

    def _mk_probe(ok: bool, score: float) -> Dict[str, Any]:
        return {
            "exec_ok": ok,
            "non_blank_ok": ok,
            "has_nan": False,
            "timed_out": False,
            "probe_score": score if ok else 0.0,
            "score_breakdown": {
                "geometry_richness": 18.0 if ok else 0.0,
                "grounding_vertical": 22.0 if ok else 0.0,
                "anti_clipping": 18.0 if ok else 0.0,
                "framing_coverage": 12.0 if ok else 0.0,
                "ui_responsiveness": max(0.0, score - 70.0) if ok else 0.0,
            },
            "mesh_count": 12 if ok else 0,
            "triangle_count": 600 if ok else 0,
            "floating_groups": [],
            "sunken_groups": [],
            "clipping_pairs": [],
            "ui_controls_count": 2 if ok else 0,
            "ui_controls_responsive": 2 if ok else 0,
        }

    mock_gen: Dict[Tuple[str, str], Dict[str, Any]] = {}
    mock_judge: Dict[Tuple[str, str, str], Dict[str, Any]] = {}

    def _add_pair(pname: str, lg: str, rg: str, tid: str, ab_m: str, ba_m: str) -> None:
        ab_raw = "A" if ab_m == "left" else ("B" if ab_m == "right" else ab_m)
        ba_raw = "B" if ba_m == "left" else ("A" if ba_m == "right" else ba_m)
        mock_judge[(pname, tid, "AB")] = {
            "pair_name": pname, "task_id": tid, "order": "AB",
            "left_group": lg, "right_group": rg,
            "winner_raw": ab_raw, "winner_mapped": ab_m, "reason": "dry-run AB",
        }
        mock_judge[(pname, tid, "BA")] = {
            "pair_name": pname, "task_id": tid, "order": "BA",
            "left_group": lg, "right_group": rg,
            "winner_raw": ba_raw, "winner_mapped": ba_m, "reason": "dry-run BA",
        }

    for i, task in enumerate(tasks):
        tid = str(task["task_id"])
        v1_code = f"export function buildScene() {{ /* {tid} */ }}"
        v1_sha = sha256_text(v1_code)
        fake_img_sha = sha256_text(f"img_{tid}")

        g0_ok = i >= 10
        g0_sc = 60.0 if g0_ok else 0.0

        if i <= 7:
            g4_ok, g4_sc, g4_ab, g4_ba = True, 85.0, "left", "left"
        elif i <= 9:
            g4_ok, g4_sc, g4_ab, g4_ba = False, 0.0, "TIE", "TIE"
        elif i <= 21:
            g4_ok, g4_sc, g4_ab, g4_ba = True, 88.0, "left", "left"
        elif i <= 23:
            g4_ok, g4_sc, g4_ab, g4_ba = True, 62.0, "left", "right"  # swap_disagree
        elif i <= 25:
            g4_ok, g4_sc, g4_ab, g4_ba = True, 60.0, "TIE", "TIE"
        elif i <= 27:
            g4_ok, g4_sc, g4_ab, g4_ba = True, 52.0, "right", "right"  # judge regression
        elif i == 28:
            g4_ok, g4_sc, g4_ab, g4_ba = False, 0.0, "right", "right"  # BOTH exec & judge reg
        else:
            g4_ok, g4_sc, g4_ab, g4_ba = False, 0.0, "right", "TIE"    # exec reg + swap_disagree

        for grp, ok, sc, has_img in (
            ("G0", g0_ok, g0_sc, False),
            ("G3", i >= 12, 65.0 if i >= 12 else 0.0, True),
            ("G_novis", i >= 6, 74.0 if i >= 6 else 0.0, False),
            ("G4", g4_ok, g4_sc, True),
        ):
            mock_gen[(tid, grp)] = {
                "task_id": tid,
                "domain": task["domain"],
                "title": task["title"],
                "group": grp,
                "v1_source_sha256": v1_sha,
                "code_sha256": v1_sha if grp == "G0" else sha256_text(f"{tid}_{grp}"),
                "input_image_path": f"/fake/{tid}_G0/diag_4view.png" if has_img else None,
                "input_image_sha256": fake_img_sha if has_img else None,
                "raw_output": f"<edit_plan>fix</edit_plan>\n```javascript\n{v1_code}\n```",
                "visual_observation": "Checked [1]-[4]." if has_img else "",
                "edit_plan": "1. Fix grounding.",
                "code_js": v1_code,
                "edit_distance_from_v1": 0.0 if grp == "G0" else 0.35,
                "prompt_tokens": 1200 if grp == "G0" else (3800 if has_img else 2700),
                "completion_tokens": 900 if grp == "G0" else 1300,
                "total_tokens": 2100 if grp == "G0" else (5100 if has_img else 4000),
                "latency_s": 12.0 if grp == "G0" else 18.0,
                "render_dir": f"/nonexistent_dryrun/{tid}_{grp}",
                "probe_report": _mk_probe(ok, sc),
            }

        _add_pair("G4_vs_G0", "G4", "G0", tid, g4_ab, g4_ba)
        _add_pair("G3_vs_G0", "G3", "G0", tid, "left" if i % 3 == 0 else "TIE", "left" if i % 3 == 0 else "TIE")
        _add_pair("G_novis_vs_G0", "G_novis", "G0", tid, "left" if i < 18 else "right", "left" if i < 18 else "right")
        _add_pair("G4_vs_G_novis", "G4", "G_novis", tid, "left" if i < 20 else "right", "left" if i < 20 else "right")
        _add_pair("G4_vs_G3", "G4", "G3", tid, "left" if i < 24 else "TIE", "left" if i < 24 else "TIE")

    resolved = load_json(resolved_path) if resolved_path.is_file() else {}
    summary = build_eval_summary(tasks, mock_gen, mock_judge, resolved=resolved)

    # Assert Shared-Draft Integrity
    assert summary["shared_draft_integrity"]["all_verified"] is True
    assert summary["shared_draft_integrity"]["novis_zero_image_verified"] == 30

    # Assert G4 stats & exact binomtest
    g4_m = summary["group_metrics"]["G4"]
    assert g4_m["crash_recovery"]["recovered_count"] == 8
    assert g4_m["crash_recovery"]["g0_not_runnable_count"] == 10
    assert abs(g4_m["crash_recovery"]["crash_recovery_rate"] - 0.8) < 1e-9
    assert g4_m["regression_vs_g0"]["exec_regression_count"] == 2
    assert g4_m["regression_vs_g0"]["judge_regression_count"] == 3
    assert g4_m["regression_vs_g0"]["total_regression_count"] == 4  # deduplicated union!
    assert abs(g4_m["regression_vs_g0"]["regression_rate"] - round(4 / 30, 4)) < 1e-9

    p_g4_g0 = summary["pairwise_judgments"]["G4_vs_G0"]
    assert p_g4_g0["total_n"] == 30
    assert p_g4_g0["left_wins"] == 20
    assert p_g4_g0["right_wins"] == 3
    assert p_g4_g0["ties"] == 4
    assert p_g4_g0["swap_disagree"] == 3
    assert p_g4_g0["invalid"] == 0
    assert abs(p_g4_g0["consistent_win_rate"] - round(20 / 30, 4)) < 1e-9
    assert p_g4_g0["decisive_n"] == 23
    assert abs(p_g4_g0["decisive_win_rate"] - round(20 / 23, 4)) < 1e-9
    expected_p = round(float(scipy_stats.binomtest(20, 23, 0.5, alternative="two-sided").pvalue), 6)
    assert abs(p_g4_g0["p_value"] - expected_p) < 1e-9
    assert p_g4_g0["statistically_significant_05"] is True

    # Assert G4+Guard deterministic fallback
    gg_m = summary["group_metrics"]["G4+Guard"]
    assert gg_m["guard_fallback_count"] == 4
    assert gg_m["regression_vs_g0"]["exec_regression_count"] == 0
    assert gg_m["regression_vs_g0"]["judge_regression_count"] == 2
    assert gg_m["regression_vs_g0"]["total_regression_count"] == 2
    p_gg_g0 = summary["pairwise_judgments"]["G4+Guard_vs_G0"]
    assert p_gg_g0["left_wins"] == 20
    assert p_gg_g0["right_wins"] == 2
    assert p_gg_g0["ties"] == 6
    assert p_gg_g0["swap_disagree"] == 2
    assert p_gg_g0["total_n"] == 30

    # Assert negative pairing check detects mismatched v1_source_sha256
    bad_gen = dict(mock_gen)
    bad_entry = dict(bad_gen[(tasks[0]["task_id"], "G4")])
    bad_entry["v1_source_sha256"] = "0" * 64
    bad_gen[(tasks[0]["task_id"], "G4")] = bad_entry
    bad_summary = build_eval_summary(tasks, bad_gen, mock_judge, resolved=resolved)
    assert bad_summary["shared_draft_integrity"]["all_verified"] is False

    # Assert Cohen's kappa
    k_perfect = compute_cohens_kappa(["left", "right", "TIE", "left"], ["left", "right", "TIE", "left"])
    assert k_perfect["cohens_kappa"] == 1.0
    k_partial = compute_cohens_kappa(["left", "left", "right", "right"], ["left", "right", "right", "right"])
    assert abs(k_partial["cohens_kappa"] - 0.5) < 1e-6

    # Assert 4-bit BnB skip modules parity with ms-swift training (zero GPU)
    bnb_cfg = build_eval_bnb_config(4)
    assert bnb_cfg is not None
    assert set(bnb_cfg.llm_int8_skip_modules) == set(MS_SWIFT_QWEN3VL_BNB_SKIP_MODULES)

    report = {
        "dry_run_passed": True,
        "zero_gpu_enforced": True,
        "zero_api_calls": True,
        "test_tasks_verified": len(tasks),
        "domains_verified": dict(dom_counts),
        "cache_env": cache_env,
        "bnb_skip_modules_parity": list(bnb_cfg.llm_int8_skip_modules),
        "sample_assertions": {
            "G4_vs_G0_consistent_win_rate": p_g4_g0["consistent_win_rate"],
            "G4_vs_G0_swap_disagree": p_g4_g0["swap_disagree"],
            "G4_vs_G0_p_value": p_g4_g0["p_value"],
            "G4_crash_recovery_rate": g4_m["crash_recovery"]["crash_recovery_rate"],
            "G4_regression_rate": g4_m["regression_vs_g0"]["regression_rate"],
            "G4_guard_exec_regression_count": gg_m["regression_vs_g0"]["exec_regression_count"],
            "cohens_kappa_partial": k_partial["cohens_kappa"],
        },
    }
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


# ---------------------------------------------------------------------------
# Main CLI Entry Point
# ---------------------------------------------------------------------------

def parse_cli() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Phase 5: Held-Out 30-Task 4-Group Controlled Paired Evaluation & Bidirectional Judge."
    )
    parser.add_argument(
        "--stage",
        choices=("all", "generate", "render", "judge", "aggregate"),
        default="all",
        help="Pipeline stage to execute (default: all).",
    )
    parser.add_argument("--dry-run", action="store_true", help="Zero-GPU, zero-API unit verification suite.")
    parser.add_argument("--config", type=str, default=str(DEFAULT_CONFIG_PATH))
    parser.add_argument("--resolved-models", type=str, default=str(DEFAULT_RESOLVED_PATH))
    parser.add_argument("--test-tasks", type=str, default=str(DEFAULT_TEST_TASKS_PATH))
    parser.add_argument("--eval-dir", type=str, default=str(DEFAULT_EVAL_DIR))
    parser.add_argument("--best-g4-file", type=str, default=str(DEFAULT_BEST_G4_FILE))
    parser.add_argument("--best-novis-file", type=str, default=str(DEFAULT_BEST_NOVIS_FILE))
    parser.add_argument("--groups", type=str, default=",".join(CORE_GROUPS), help="Comma-separated core groups.")
    parser.add_argument("--max-tasks", type=int, default=None, help="Optional subset limit for debugging.")
    parser.add_argument("--temperature", type=float, default=DEFAULT_TEMPERATURE)
    parser.add_argument("--top-p", type=float, default=DEFAULT_TOP_P)
    parser.add_argument("--g0-max-new-tokens", type=int, default=DEFAULT_G0_MAX_NEW_TOKENS)
    parser.add_argument("--refine-max-new-tokens", type=int, default=DEFAULT_REFINE_MAX_NEW_TOKENS)
    parser.add_argument("--text-batch-size", type=int, default=DEFAULT_TEXT_BATCH_SIZE)
    parser.add_argument("--vision-batch-size", type=int, default=DEFAULT_VISION_BATCH_SIZE)
    parser.add_argument("--render-workers", type=int, default=8)
    parser.add_argument("--render-timeout-s", type=int, default=25)
    parser.add_argument("--judge-workers", type=int, default=None)
    return parser.parse_args()


def main() -> int:
    args = parse_cli()
    config_path = Path(args.config)
    resolved_path = Path(args.resolved_models)
    test_tasks_path = Path(args.test_tasks)
    eval_dir = Path(args.eval_dir)

    if args.dry_run:
        return run_dry_run_tests(test_tasks_path, config_path, resolved_path)

    config = load_yaml(config_path)
    configure_safe_cache_env(config)
    resolved = load_json(resolved_path)

    tasks = read_jsonl(test_tasks_path)
    if args.max_tasks is not None:
        tasks = tasks[: int(args.max_tasks)]
    if not tasks:
        raise ValueError(f"No test tasks loaded from {test_tasks_path}")

    groups_to_run = [g.strip() for g in args.groups.split(",") if g.strip()]
    for g in groups_to_run:
        if g not in CORE_GROUPS:
            raise ValueError(f"Unsupported group {g!r}; expected subset of {CORE_GROUPS}")

    eval_dir.mkdir(parents=True, exist_ok=True)
    generations_path = eval_dir / "generations.jsonl"
    judge_path = eval_dir / "judge_main.jsonl"
    summary_path = eval_dir / "eval_summary.json"
    renders_root = eval_dir / "renders"
    adapter_audit_path = eval_dir / "adapter_loading_audit.json"

    gen_map: Dict[Tuple[str, str], Dict[str, Any]] = {}
    for row in read_jsonl(generations_path):
        if row.get("task_id") and row.get("group"):
            gen_map[(str(row["task_id"]), str(row["group"]))] = row

    adapter_audits: Dict[str, Any] = {}
    if adapter_audit_path.is_file():
        try:
            adapter_audits = load_json(adapter_audit_path)
        except Exception:
            adapter_audits = {}

    if args.stage in ("all", "generate"):
        gen_map, adapter_audits = run_generation_stage(
            tasks=tasks,
            config=config,
            resolved=resolved,
            eval_dir=eval_dir,
            best_g4_file=Path(args.best_g4_file),
            best_novis_file=Path(args.best_novis_file),
            groups_to_run=groups_to_run,
            temperature=float(args.temperature),
            top_p=float(args.top_p),
            g0_max_new_tokens=int(args.g0_max_new_tokens),
            refine_max_new_tokens=int(args.refine_max_new_tokens),
            text_batch_size=int(args.text_batch_size),
            vision_batch_size=int(args.vision_batch_size),
            render_workers=int(args.render_workers),
            render_timeout_s=int(args.render_timeout_s),
        )

    if args.stage in ("all", "render"):
        render_missing_for_groups(
            tasks=tasks,
            groups=groups_to_run,
            gen_map=gen_map,
            renders_root=renders_root,
            generations_path=generations_path,
            timeout_s=int(args.render_timeout_s),
            max_workers=int(args.render_workers),
        )

    judge_map: Dict[Tuple[str, str, str], Dict[str, Any]] = {}
    for row in read_jsonl(judge_path):
        k = (str(row.get("pair_name", "")), str(row.get("task_id", "")), str(row.get("order", "")))
        if all(k):
            judge_map[k] = row

    if args.stage in ("all", "judge"):
        judge_map = run_main_judge_stage(
            tasks=tasks,
            gen_map=gen_map,
            config=config,
            resolved=resolved,
            eval_dir=eval_dir,
            judge_workers=args.judge_workers,
            pairs=MAIN_JUDGE_PAIRS,
        )

    if args.stage in ("all", "aggregate"):
        # Ensure probe_report hydrated from disk if render happened separately
        for task in tasks:
            tid = str(task["task_id"])
            for grp in CORE_GROUPS:
                rec = gen_map.get((tid, grp))
                if rec is not None and rec.get("probe_report") is None:
                    rdir = Path(str(rec.get("render_dir") or (renders_root / f"{tid}_{grp}")))
                    pr = load_valid_probe_report(rdir)
                    if pr is not None:
                        rec["probe_report"] = pr

        summary = build_eval_summary(
            tasks=tasks,
            gen_map=gen_map,
            judge_map=judge_map,
            resolved=resolved,
            adapter_audits=adapter_audits,
            pairs=MAIN_JUDGE_PAIRS,
        )
        write_json_atomic(summary_path, summary)
        print(f"[AGGREGATE] Wrote evaluation summary -> {summary_path}", flush=True)
        for grp in ALL_REPORTED_GROUPS:
            gm = summary["group_metrics"][grp]
            print(
                f"  {grp:8s} | Exec@1={gm['exec_at_1']*100:5.1f}% | NonBlank={gm['non_blank_at_1']*100:5.1f}% | "
                f"Probe(all)={gm['probe_score_mean_all']} | Probe(run)={gm['probe_score_mean_runnable']} | "
                f"Reg={gm['regression_vs_g0']['regression_rate']*100:5.1f}%",
                flush=True,
            )
        for pname, ps in summary["pairwise_judgments"].items():
            print(
                f"  {pname:16s} | W={ps['left_wins']} L={ps['right_wins']} T={ps['ties']} "
                f"SD={ps['swap_disagree']} Inv={ps['invalid']} | "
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
