#!/usr/bin/env python3
"""Phase 4b: ms-swift rsLoRA / QLoRA Training Orchestrator & Post-Train Smoke Test.

Supports matched two-model sequential training on GPU 0 (visual G4 vs pure-text
G_novis) at default `max_length=7680` (configurable via `--max-length`):

  --mode visual (Model A / G4 — Visual + Probe SFT):
    - Requires `outputs/logs/loss_mask_audit.json` (`passed==True`, `synthetic_smoke==False`, `mode=="visual"`).
    - Data: `data/sft_train.jsonl`, `data/sft_val.jsonl`.
    - Freeze policy: `--freeze_vit true --freeze_aligner false --freeze_llm false`.
    - Outputs: `outputs/checkpoints/lora_g4/`, `outputs/checkpoints/best_lora_path.txt` &
      `outputs/checkpoints/best_lora_g4_path.txt`, `outputs/logs/train_metrics_g4.json` &
      `outputs/logs/train_metrics.json`, `outputs/logs/lora_g4_smoke_test.json`.

  --mode novis (Model B / G_novis — Matched Same-Data No-Vision SFT):
    - Requires `outputs/logs/loss_mask_audit_novis.json` (`passed==True`, `synthetic_smoke==False`, `mode=="novis"`).
    - Data: `data/sft_novis_train.jsonl`, `data/sft_novis_val.jsonl` (pure text, no images).
    - Freeze policy: `--freeze_vit true --freeze_aligner true --freeze_llm false`.
    - ALL other hyperparameters 100% identical to Model A.
    - Outputs: `outputs/checkpoints/lora_novis/`, `outputs/checkpoints/best_lora_novis_path.txt`,
      `outputs/logs/train_metrics_novis.json`, `outputs/logs/lora_novis_smoke_test.json`.

NEVER enables `--packing`.

Modes:
  --dry-run         Zero-GPU validation of env, CLI flags via ms-swift's SftArguments,
                    dataset/template compatibility, quantization config, and gate status.
  --verify-only     Verify best LoRA path file(s), adapter weights, and metrics JSON.
  --smoke-test-only Run post-training single-sample Base+LoRA inference smoke test.
  (default)         Run full ms-swift SFT training, parse metrics, export best LoRA
                    path, and run single-sample post-training smoke test (unless
                    `--skip-smoke-test` is set).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shlex
import subprocess
import sys
import tempfile
import time
import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import yaml

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.local_vlm import configure_safe_cache_env
from src.probes import extract_js_code


DEFAULT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
DEFAULT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"
DEFAULT_MAX_LENGTH = 7680
SMOKE_IMAGE_PATH = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal" / "diag_4view.png"

MODE_DEFAULTS: Dict[str, Dict[str, Any]] = {
    "visual": {
        "model_label": "G4 (Visual+Probe SFT)",
        "train_file": PROJECT_ROOT / "data" / "sft_train.jsonl",
        "val_file": PROJECT_ROOT / "data" / "sft_val.jsonl",
        "audit_json": PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit.json",
        "output_dir": PROJECT_ROOT / "outputs" / "checkpoints" / "lora_g4",
        "best_lora_files": [
            PROJECT_ROOT / "outputs" / "checkpoints" / "best_lora_path.txt",
            PROJECT_ROOT / "outputs" / "checkpoints" / "best_lora_g4_path.txt",
        ],
        "metrics_json_files": [
            PROJECT_ROOT / "outputs" / "logs" / "train_metrics_g4.json",
            PROJECT_ROOT / "outputs" / "logs" / "train_metrics.json",
        ],
        "log_file": PROJECT_ROOT / "outputs" / "logs" / "train_lora_g4.log",
        "smoke_json": PROJECT_ROOT / "outputs" / "logs" / "lora_g4_smoke_test.json",
        "freeze_vit": True,
        "freeze_aligner": False,
        "freeze_llm": False,
    },
    "novis": {
        "model_label": "G_novis (Matched No-Vision SFT)",
        "train_file": PROJECT_ROOT / "data" / "sft_novis_train.jsonl",
        "val_file": PROJECT_ROOT / "data" / "sft_novis_val.jsonl",
        "audit_json": PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit_novis.json",
        "output_dir": PROJECT_ROOT / "outputs" / "checkpoints" / "lora_novis",
        "best_lora_files": [
            PROJECT_ROOT / "outputs" / "checkpoints" / "best_lora_novis_path.txt",
        ],
        "metrics_json_files": [
            PROJECT_ROOT / "outputs" / "logs" / "train_metrics_novis.json",
        ],
        "log_file": PROJECT_ROOT / "outputs" / "logs" / "train_lora_novis.log",
        "smoke_json": PROJECT_ROOT / "outputs" / "logs" / "lora_novis_smoke_test.json",
        "freeze_vit": True,
        "freeze_aligner": True,
        "freeze_llm": False,
    },
}


def _load_yaml(path: Path) -> Dict[str, Any]:
    if not path.is_file():
        raise FileNotFoundError(f"Config YAML not found: {path}")
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def _load_json(path: Path) -> Dict[str, Any]:
    if not path.is_file():
        raise FileNotFoundError(f"JSON file not found: {path}")
    with path.open("r", encoding="utf-8") as f:
        return json.load(f) or {}


def _bool_str(val: Any) -> str:
    return "true" if bool(val) else "false"


def _resolve_swift_executable() -> Path:
    """Return the `swift` CLI executable co-located with the active Python interpreter."""
    cand = Path(sys.executable).resolve().parent / "swift"
    if cand.is_file():
        return cand
    venv_cand = PROJECT_ROOT / ".venv" / "bin" / "swift"
    if venv_cand.is_file():
        return venv_cand
    raise FileNotFoundError(f"Could not locate `swift` executable near {sys.executable} or {venv_cand}")


def _check_loss_mask_audit_gate(
    audit_json_path: Path,
    expected_mode: str,
    expected_max_length: int,
) -> Tuple[bool, str, Optional[Dict[str, Any]]]:
    """Verify Phase 4a mandatory loss mask audit passed for the matching mode."""
    if not audit_json_path.is_file():
        return (
            False,
            f"Mandatory pre-train audit file missing: {audit_json_path}. "
            f"Run `scripts/04a_verify_loss_mask.py --mode {expected_mode} --max-length {expected_max_length}` first!",
            None,
        )
    try:
        audit = _load_json(audit_json_path)
    except Exception as exc:
        return False, f"Failed to parse {audit_json_path}: {exc}", None

    if audit.get("synthetic_smoke", False):
        return (
            False,
            f"Audit file {audit_json_path} was produced in --synthetic-smoke mode; "
            f"run real Gate 3 audit for --mode {expected_mode} first!",
            audit,
        )

    audit_mode = audit.get("mode")
    if audit_mode != expected_mode:
        return (
            False,
            f"Audit mode mismatch in {audit_json_path}: got mode={audit_mode!r}, expected {expected_mode!r}.",
            audit,
        )

    audit_max_len = audit.get("max_length") or (audit.get("config") or {}).get("max_length")
    if audit_max_len is not None and int(audit_max_len) != int(expected_max_length):
        return (
            False,
            f"Audit max_length mismatch in {audit_json_path}: audited {audit_max_len}, training requests {expected_max_length}.",
            audit,
        )

    if audit.get("passed") is not True:
        return (
            False,
            f"Pre-train loss mask audit FAILED (`passed={audit.get('passed')}`): "
            f"failures={audit.get('failures')}",
            audit,
        )

    return True, f"PASSED (mode={expected_mode}, max_length={expected_max_length})", audit


def _build_training_env(
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    *,
    dry_run: bool = False,
    use_hf_mirror: bool = False,
) -> Dict[str, str]:
    """Build exact subprocess environment variables for ms-swift SFT."""
    env = dict(os.environ)

    cache_cfg = config.get("cache", {}) or {}
    vlm_cfg = config.get("vlm_inference", {}) or {}
    train_cfg = config.get("training", {}) or {}
    hw = resolved.get("hardware", {}) or {}

    hf_home = os.path.expanduser(str(cache_cfg.get("hf_home", "~/.cache/huggingface")))
    hf_hub_cache = str(Path(hf_home) / "hub")
    ms_cache = os.path.expanduser(str(cache_cfg.get("modelscope_cache", "~/.cache/modelscope")))

    for var, target in (
        ("HF_HOME", hf_home),
        ("HF_HUB_CACHE", hf_hub_cache),
        ("MODELSCOPE_CACHE", ms_cache),
    ):
        cur = env.get(var, "")
        if not cur:
            env[var] = target

    if dry_run:
        env["CUDA_VISIBLE_DEVICES"] = ""
    else:
        gpu_idx = hw.get("selected_gpu_index")
        if gpu_idx is None:
            raise ValueError("configs/resolved_models.json missing `hardware.selected_gpu_index`")
        env["CUDA_VISIBLE_DEVICES"] = str(int(gpu_idx))

    env["IMAGE_MAX_TOKEN_NUM"] = str(int(vlm_cfg.get("image_max_token_num", 1024)))
    env["PYTORCH_CUDA_ALLOC_CONF"] = str(train_cfg.get("pytorch_cuda_alloc_conf", "expandable_segments:True"))
    env["USE_SWIFT_V5"] = str(train_cfg.get("use_swift_v5", 0))
    env["USE_HF"] = "1"
    env["TOKENIZERS_PARALLELISM"] = "false"

    if use_hf_mirror and not env.get("HF_ENDPOINT"):
        mirror = cache_cfg.get("hf_endpoint_mirror", "https://hf-mirror.com")
        if mirror:
            env["HF_ENDPOINT"] = str(mirror)

    return env


def build_swift_sft_cli_args(
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    train_file: Path,
    val_file: Path,
    run_output_dir: Path,
    *,
    mode: str,
    max_length: int,
) -> List[str]:
    """Construct exact matched CLI arguments for `swift sft` (ms-swift 4.6.2).

    Model A (`visual`) and Model B (`novis`) share 100% identical hyperparameters
    except `freeze_aligner` (`false` for visual vs `true` for novis) and their
    respective dataset/output paths.
    """
    hw = resolved.get("hardware", {}) or {}
    train_cfg = config.get("training", {}) or {}
    proj_cfg = config.get("project", {}) or {}
    mdef = MODE_DEFAULTS[mode]

    student_model = hw.get("student_model")
    if not student_model:
        raise ValueError("configs/resolved_models.json has no valid `hardware.student_model`")
    quant_bits = int(hw.get("quant_bits") or 16)
    if quant_bits not in (4, 16):
        raise ValueError(f"Unsupported quant_bits={quant_bits}; expected 4 or 16.")

    # Hard SSOT invariants
    if bool(train_cfg.get("packing", False)):
        raise ValueError("SSOT VIOLATION: `training.packing` MUST be False (NEVER enable --packing)!")
    if str(train_cfg.get("loss_scale", "last_round")) != "last_round":
        raise ValueError(f"SSOT VIOLATION: `training.loss_scale` must be 'last_round', got {train_cfg.get('loss_scale')!r}")

    cli: List[str] = [
        "--model", str(student_model),
        "--use_hf", "true",
        "--dataset", str(train_file.resolve()),
        "--val_dataset", str(val_file.resolve()),
        "--split_dataset_ratio", "0",
        "--output_dir", str(run_output_dir.resolve()),
        "--add_version", "false",
        # Tuner / rsLoRA (identical across visual & novis)
        "--tuner_type", str(train_cfg.get("tuner_type", "lora")),
        "--use_rslora", _bool_str(train_cfg.get("use_rslora", True)),
        "--lora_rank", str(int(train_cfg.get("lora_rank", 16))),
        "--lora_alpha", str(int(train_cfg.get("lora_alpha", 32))),
        "--lora_dropout", str(float(train_cfg.get("lora_dropout", 0.05))),
        "--target_modules", str(train_cfg.get("target_modules", "all-linear")),
        # Module freezing policy (mode-locked: aligner unfrozen only for visual)
        "--freeze_vit", _bool_str(mdef["freeze_vit"]),
        "--freeze_aligner", _bool_str(mdef["freeze_aligner"]),
        "--freeze_llm", _bool_str(mdef["freeze_llm"]),
        # Loss mask & precision (identical across visual & novis)
        "--loss_scale", "last_round",
        "--torch_dtype", str(train_cfg.get("torch_dtype", "bfloat16")),
        # Batch & optimizer schedule (identical across visual & novis)
        "--per_device_train_batch_size", str(int(train_cfg.get("per_device_train_batch_size", 1))),
        "--per_device_eval_batch_size", "1",
        "--gradient_accumulation_steps", str(int(train_cfg.get("gradient_accumulation_steps", 8))),
        "--learning_rate", str(float(train_cfg.get("learning_rate", 1e-4))),
        "--lr_scheduler_type", str(train_cfg.get("lr_scheduler_type", "cosine")),
        "--warmup_ratio", str(float(train_cfg.get("warmup_ratio", 0.05))),
        "--weight_decay", str(float(train_cfg.get("weight_decay", 0.01))),
        "--num_train_epochs", str(int(train_cfg.get("num_train_epochs", 3))),
        # Sequence length & memory (identical across visual & novis; NEVER enable --packing)
        "--max_length", str(int(max_length)),
        "--truncation_strategy", str(train_cfg.get("truncation_strategy", "delete")),
        "--gradient_checkpointing", _bool_str(train_cfg.get("gradient_checkpointing", True)),
        "--packing", "false",
        # Eval & best checkpoint selection (identical across visual & novis)
        "--eval_strategy", str(train_cfg.get("eval_strategy", "epoch")),
        "--save_strategy", str(train_cfg.get("save_strategy", "epoch")),
        "--load_best_model_at_end", _bool_str(train_cfg.get("load_best_model_at_end", True)),
        "--metric_for_best_model", str(train_cfg.get("metric_for_best_model", "eval_loss")),
        "--greater_is_better", "false",
        # Operational safety flags for ms-swift 4.6.2 + datasets 5.0.0 + no tensorboard
        "--save_total_limit", "3",
        "--lazy_tokenize", "true",
        "--dataloader_num_workers", "1",
        "--logging_steps", "1",
        "--seed", str(int(proj_cfg.get("seed", 42))),
        "--report_to", "none",
    ]

    # 4-bit NF4 QLoRA (ms-swift 4.6.2 REQUIRES `--quant_method bnb` alongside `--quant_bits 4`!)
    if quant_bits == 4:
        cli.extend([
            "--quant_method", "bnb",
            "--quant_bits", "4",
            "--bnb_4bit_compute_dtype", str(train_cfg.get("bnb_4bit_compute_dtype", "bfloat16")),
            "--bnb_4bit_quant_type", str(train_cfg.get("bnb_4bit_quant_type", "nf4")),
            "--bnb_4bit_use_double_quant", "true",
        ])

    return cli


def _is_valid_lora_dir(path: Path) -> bool:
    if not path.is_dir():
        return False
    has_cfg = (path / "adapter_config.json").is_file()
    has_weights = (
        (path / "adapter_model.safetensors").is_file()
        or (path / "adapter_model.bin").is_file()
    )
    return has_cfg and has_weights


def _parse_training_outputs(
    run_output_dir: Path,
    log_text: str,
    duration_s: float,
) -> Dict[str, Any]:
    """Parse ms-swift logging.jsonl, trainer_state.json, and raw log text into structured metrics."""
    log_history: List[Dict[str, Any]] = []
    best_ckpt: Optional[str] = None
    last_ckpt: Optional[str] = None
    best_metric: Optional[float] = None
    global_step: Optional[int] = None
    model_param_info: Optional[str] = None
    peak_vram_gib: Optional[float] = None

    logging_jsonl = run_output_dir / "logging.jsonl"
    if logging_jsonl.is_file():
        for raw in logging_jsonl.read_text(encoding="utf-8").splitlines():
            s = raw.strip()
            if not s:
                continue
            try:
                entry = json.loads(s)
            except json.JSONDecodeError:
                continue
            if "best_model_checkpoint" in entry and entry["best_model_checkpoint"]:
                best_ckpt = str(entry["best_model_checkpoint"])
            if "last_model_checkpoint" in entry and entry["last_model_checkpoint"]:
                last_ckpt = str(entry["last_model_checkpoint"])
            if "best_metric" in entry and entry["best_metric"] is not None:
                best_metric = float(entry["best_metric"])
            if "global_step" in entry and entry["global_step"] is not None:
                global_step = int(entry["global_step"])
            if "model_parameter_info" in entry and entry["model_parameter_info"]:
                model_param_info = str(entry["model_parameter_info"])
            if "log_history" in entry and isinstance(entry["log_history"], list):
                log_history = entry["log_history"]
            mem = entry.get("memory")
            if isinstance(mem, dict):
                for v in mem.values():
                    if isinstance(v, (int, float)):
                        peak_vram_gib = max(peak_vram_gib or 0.0, float(v))
            elif isinstance(mem, (int, float)):
                peak_vram_gib = max(peak_vram_gib or 0.0, float(mem))

    ckpt_dirs = sorted(
        [p for p in run_output_dir.glob("checkpoint-*") if p.is_dir()],
        key=lambda p: int(m.group(1)) if (m := re.search(r"checkpoint-(\d+)$", p.name)) else -1,
    )
    for ckpt in reversed(ckpt_dirs):
        ts_path = ckpt / "trainer_state.json"
        if ts_path.is_file():
            try:
                ts = _load_json(ts_path)
            except Exception:
                continue
            if not log_history and isinstance(ts.get("log_history"), list):
                log_history = ts["log_history"]
            if not best_ckpt and ts.get("best_model_checkpoint"):
                best_ckpt = str(ts["best_model_checkpoint"])
            if best_metric is None and ts.get("best_metric") is not None:
                best_metric = float(ts["best_metric"])
            if global_step is None and ts.get("global_step") is not None:
                global_step = int(ts["global_step"])
            break

    for rec in log_history:
        if not isinstance(rec, dict):
            continue
        for k in ("memory(GiB)", "max_memory", "peak_memory_gib"):
            val = rec.get(k)
            if isinstance(val, (int, float)):
                peak_vram_gib = max(peak_vram_gib or 0.0, float(val))
    for match in re.finditer(r"memory\(GiB\)'?:\s*([0-9]+(?:\.[0-9]+)?)", log_text):
        try:
            peak_vram_gib = max(peak_vram_gib or 0.0, float(match.group(1)))
        except ValueError:
            pass

    train_steps: List[Dict[str, Any]] = []
    eval_entries: List[Dict[str, Any]] = []
    final_train_loss: Optional[float] = None

    for rec in log_history:
        if not isinstance(rec, dict):
            continue
        if "eval_loss" in rec:
            eval_entries.append(rec)
        elif "loss" in rec:
            train_steps.append(rec)
        if "train_loss" in rec:
            try:
                final_train_loss = float(rec["train_loss"])
            except (TypeError, ValueError):
                pass

    epoch_metrics: List[Dict[str, Any]] = []
    prev_step = 0
    for idx, ev in enumerate(eval_entries, start=1):
        step = int(ev.get("step", 0))
        epoch_val = float(ev.get("epoch", idx))
        epoch_train_losses = [
            float(t["loss"])
            for t in train_steps
            if prev_step < int(t.get("step", 0)) <= step and isinstance(t.get("loss"), (int, float))
        ]
        mean_train_loss = (
            round(sum(epoch_train_losses) / len(epoch_train_losses), 6)
            if epoch_train_losses
            else None
        )
        last_train_loss = round(epoch_train_losses[-1], 6) if epoch_train_losses else None
        epoch_metrics.append({
            "epoch": round(epoch_val, 4),
            "step": step,
            "train_loss_epoch_mean": mean_train_loss,
            "train_loss_last_step": last_train_loss,
            "eval_loss": round(float(ev["eval_loss"]), 6),
            "eval_token_acc": (
                round(float(ev["eval_token_acc"]), 6)
                if isinstance(ev.get("eval_token_acc"), (int, float))
                else None
            ),
        })
        prev_step = step

    resolved_best: Optional[Path] = None
    if best_ckpt:
        cand = Path(best_ckpt)
        if not cand.is_absolute():
            cand = (run_output_dir / cand).resolve()
        if _is_valid_lora_dir(cand):
            resolved_best = cand

    if resolved_best is None and epoch_metrics:
        best_ev = min(epoch_metrics, key=lambda e: e["eval_loss"])
        cand = run_output_dir / f"checkpoint-{best_ev['step']}"
        if _is_valid_lora_dir(cand):
            resolved_best = cand.resolve()
            best_metric = best_ev["eval_loss"]

    if resolved_best is None:
        for ckpt in reversed(ckpt_dirs):
            if _is_valid_lora_dir(ckpt):
                resolved_best = ckpt.resolve()
                break

    if resolved_best is None and _is_valid_lora_dir(run_output_dir):
        resolved_best = run_output_dir.resolve()

    return {
        "run_output_dir": str(run_output_dir.resolve()),
        "best_checkpoint_path": str(resolved_best) if resolved_best else None,
        "last_checkpoint_path": last_ckpt,
        "best_eval_loss": best_metric,
        "final_train_loss": final_train_loss,
        "global_step": global_step,
        "duration_s": round(duration_s, 2),
        "peak_gpu_vram_gib": round(peak_vram_gib, 3) if peak_vram_gib is not None else None,
        "model_parameter_info": model_param_info,
        "epoch_metrics": epoch_metrics,
        "num_train_log_steps": len(train_steps),
        "available_checkpoints": [str(p.resolve()) for p in ckpt_dirs if _is_valid_lora_dir(p)],
    }


def run_lora_smoke_test(
    best_lora_path: Path,
    val_file: Path,
    config_path: Path,
    resolved_path: Path,
    out_json_path: Path,
    *,
    mode: str,
) -> Dict[str, Any]:
    """Load Base + best LoRA via src/local_vlm.py and run 1 val sample smoke test.

    - `visual` mode: passes val image (`diag_4view.png`), checks `<visual_observation>`, `<edit_plan>`, `buildScene`.
    - `novis` mode: passes text-only (`images=None`), checks `<edit_plan>`, `buildScene`, and logs visual_obs absence.
    """
    from src.local_vlm import LocalQwen3VL

    if not _is_valid_lora_dir(best_lora_path):
        raise FileNotFoundError(f"Invalid LoRA adapter directory: {best_lora_path}")
    if not val_file.is_file():
        raise FileNotFoundError(f"Validation JSONL not found for smoke test: {val_file}")

    first_rec: Optional[Dict[str, Any]] = None
    with val_file.open("r", encoding="utf-8") as f:
        for raw in f:
            s = raw.strip()
            if s:
                first_rec = json.loads(s)
                break
    if not first_rec:
        raise ValueError(f"Validation JSONL is empty: {val_file}")

    all_msgs = first_rec.get("messages") or []
    if all_msgs and all_msgs[-1].get("role") == "assistant":
        prompt_msgs = all_msgs[:-1]
    else:
        prompt_msgs = all_msgs

    if mode == "visual":
        images = first_rec.get("images") or []
    else:
        images = None

    task_id = str((first_rec.get("meta") or {}).get("task_id", f"val_{mode}_0"))

    config = _load_yaml(config_path)
    resolved = _load_json(resolved_path)
    hw = resolved.get("hardware", {}) or {}
    eval_gen = (config.get("vlm_inference", {}) or {}).get("eval_generation", {}) or {}

    vlm = LocalQwen3VL(
        model_id=hw.get("student_model"),
        quant_bits=hw.get("quant_bits"),
        lora_path=best_lora_path,
        device_index=hw.get("selected_gpu_index"),
        config_path=config_path,
        resolved_models_path=resolved_path,
        load_immediately=True,
    )
    try:
        gen = vlm.generate(
            messages=prompt_msgs,
            images=images,
            temperature=float(eval_gen.get("temperature", 0.2)),
            top_p=float(eval_gen.get("top_p", 0.9)),
            max_new_tokens=int(eval_gen.get("max_new_tokens", 2048)),
        )
    finally:
        vlm.unload()

    text = gen.get("text", "") or ""
    obs_match = re.search(r"<visual_observation>(.*?)</visual_observation>", text, re.DOTALL | re.IGNORECASE)
    plan_match = re.search(r"<edit_plan>(.*?)</edit_plan>", text, re.DOTALL | re.IGNORECASE)
    obs_text = obs_match.group(1).strip() if obs_match else ""
    plan_text = plan_match.group(1).strip() if plan_match else ""
    code_js = extract_js_code(text)

    has_obs = len(obs_text) >= 20
    has_obs_tag = bool(re.search(r"</?visual_observation\b", text, re.IGNORECASE))
    has_plan = len(plan_text) >= 15
    has_js = bool(code_js) and ("buildScene" in code_js)

    if mode == "visual":
        smoke_passed = bool(has_obs and has_plan and has_js)
    else:
        smoke_passed = bool(has_plan and has_js)

    result = {
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "mode": mode,
        "smoke_passed": smoke_passed,
        "task_id": task_id,
        "best_lora_path": str(best_lora_path.resolve()),
        "val_file": str(val_file.resolve()),
        "image_path": images[0] if images else None,
        "prompt_tokens": gen.get("prompt_tokens"),
        "completion_tokens": gen.get("completion_tokens"),
        "latency_s": gen.get("latency_s"),
        "checks": {
            "has_visual_observation": has_obs,
            "has_visual_observation_tag": has_obs_tag,
            "visual_observation_chars": len(obs_text),
            "has_edit_plan": has_plan,
            "edit_plan_chars": len(plan_text),
            "has_js_buildScene": has_js,
            "code_js_chars": len(code_js),
        },
        "visual_observation_preview": obs_text[:500],
        "edit_plan_preview": plan_text[:500],
        "code_js_preview": code_js[:500],
    }

    out_json_path.parent.mkdir(parents=True, exist_ok=True)
    out_json_path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[04b_train_lora] Post-train LoRA smoke test ({mode}): {'PASSED' if smoke_passed else 'FAILED'} -> {out_json_path}")
    return result


def run_dry_run(
    config: Dict[str, Any],
    resolved: Dict[str, Any],
    train_file: Path,
    val_file: Path,
    audit_json: Path,
    run_output_dir: Path,
    *,
    mode: str,
    max_length: int,
    use_hf_mirror: bool,
) -> int:
    """Zero-GPU validation of env, exact CLI args, SftArguments parsing, and dataset/template encode."""
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    configure_safe_cache_env(config)

    mdef = MODE_DEFAULTS[mode]
    swift_bin = _resolve_swift_executable()
    env = _build_training_env(config, resolved, dry_run=True, use_hf_mirror=use_hf_mirror)
    real_env = _build_training_env(config, resolved, dry_run=False, use_hf_mirror=use_hf_mirror)

    for k in ("HF_HOME", "HF_HUB_CACHE", "MODELSCOPE_CACHE", "IMAGE_MAX_TOKEN_NUM", "USE_SWIFT_V5", "USE_HF", "TOKENIZERS_PARALLELISM"):
        os.environ[k] = env[k]
    if "HF_ENDPOINT" in env:
        os.environ["HF_ENDPOINT"] = env["HF_ENDPOINT"]

    audit_ok, audit_msg, _ = _check_loss_mask_audit_gate(audit_json, expected_mode=mode, expected_max_length=max_length)
    real_cli = build_swift_sft_cli_args(
        config, resolved, train_file, val_file, run_output_dir, mode=mode, max_length=max_length
    )

    tmp_ctx = tempfile.TemporaryDirectory(prefix=f"threejs_sft_dryrun_{mode}_")
    try:
        tmp_dir = Path(tmp_ctx.name)
        used_placeholder_jsonl = False

        if mode == "visual":
            placeholder: Dict[str, Any] = {
                "messages": [
                    {"role": "system", "content": "Three.js 3D visual debugging engineer."},
                    {"role": "user", "content": "Build a grounded cabin."},
                    {"role": "assistant", "content": "```javascript\nexport function buildScene(){}\n```"},
                    {"role": "user", "content": "<image>\n4-view render & StateProbe: Probe:PASS 90/100"},
                    {
                        "role": "assistant",
                        "content": (
                            "<visual_observation>In [1]-[4], cabin looks grounded.</visual_observation>\n"
                            "<edit_plan>\n1. Add warm lantern.\n</edit_plan>\n"
                            "```javascript\nexport function buildScene(){}\n```"
                        ),
                    },
                ],
                "images": [str(SMOKE_IMAGE_PATH.resolve())],
                "meta": {"task_id": "dryrun_visual_0"},
            }
        else:
            # Pure-text novis JSONL: NO `images` field, NO `<image>` tag, NO `<visual_observation>`
            placeholder = {
                "messages": [
                    {"role": "system", "content": "Three.js 3D debugging engineer (probe-only)."},
                    {"role": "user", "content": "Build a grounded cabin."},
                    {"role": "assistant", "content": "```javascript\nexport function buildScene(){}\n```"},
                    {"role": "user", "content": "StateProbe telemetry (no render image): Probe:PASS 90/100"},
                    {
                        "role": "assistant",
                        "content": (
                            "<edit_plan>\n1. Add warm lantern.\n</edit_plan>\n"
                            "```javascript\nexport function buildScene(){}\n```"
                        ),
                    },
                ],
                "meta": {"task_id": "dryrun_novis_0"},
            }

        p_tr = tmp_dir / f"dryrun_{mode}_train.jsonl"
        p_va = tmp_dir / f"dryrun_{mode}_val.jsonl"
        p_tr.write_text(json.dumps(placeholder) + "\n", encoding="utf-8")
        p_va.write_text(json.dumps(placeholder) + "\n", encoding="utf-8")

        if train_file.is_file() and val_file.is_file():
            val_train_file = train_file
            val_val_file = val_file
        else:
            used_placeholder_jsonl = True
            val_train_file = p_tr
            val_val_file = p_va

        dry_out_dir = tmp_dir / f"dryrun_{mode}_ckpt"
        validation_cli = build_swift_sft_cli_args(
            config, resolved, val_train_file, val_val_file, dry_out_dir, mode=mode, max_length=max_length
        )

        from swift.arguments import SftArguments
        from swift.trainers import TrainerFactory
        from swift.utils import parse_args

        parsed_args, remaining = parse_args(SftArguments, validation_cli + ["--use_cpu", "true"])
        if remaining:
            raise ValueError(f"ms-swift rejected unknown/deprecated CLI flags: {remaining}")

        hw = resolved.get("hardware", {}) or {}
        quant_bits = int(hw.get("quant_bits") or 16)
        qcfg = parsed_args.get_quantization_config()

        # Verify EVERY SINGLE matched hyperparameter invariant
        assert parsed_args.packing is False, f"packing must be False, got {parsed_args.packing}"
        assert parsed_args.loss_scale == "last_round", f"loss_scale mismatch: {parsed_args.loss_scale}"
        assert parsed_args.tuner_type == "lora", f"tuner_type mismatch: {parsed_args.tuner_type}"
        assert parsed_args.use_rslora is True, f"use_rslora mismatch: {parsed_args.use_rslora}"
        assert parsed_args.lora_rank == 16, f"lora_rank mismatch: {parsed_args.lora_rank}"
        assert float(parsed_args.lora_alpha) == 32.0, f"lora_alpha mismatch: {parsed_args.lora_alpha}"
        assert abs(float(parsed_args.lora_dropout) - 0.05) < 1e-9
        assert "all-linear" in parsed_args.target_modules
        assert parsed_args.freeze_vit is mdef["freeze_vit"], f"freeze_vit mismatch: {parsed_args.freeze_vit}"
        assert parsed_args.freeze_aligner is mdef["freeze_aligner"], f"freeze_aligner mismatch: {parsed_args.freeze_aligner}"
        assert parsed_args.freeze_llm is mdef["freeze_llm"], f"freeze_llm mismatch: {parsed_args.freeze_llm}"
        assert parsed_args.max_length == int(max_length), f"max_length mismatch: {parsed_args.max_length}"
        assert parsed_args.truncation_strategy == "delete"
        assert parsed_args.gradient_checkpointing is True
        assert parsed_args.per_device_train_batch_size == 1
        assert parsed_args.gradient_accumulation_steps == 8
        assert abs(float(parsed_args.learning_rate) - 1e-4) < 1e-12
        assert parsed_args.lr_scheduler_type == "cosine"
        assert abs(float(parsed_args.weight_decay) - 0.01) < 1e-9
        assert float(parsed_args.num_train_epochs) == 3.0
        assert parsed_args.load_best_model_at_end is True
        assert parsed_args.metric_for_best_model == "eval_loss"
        assert parsed_args.greater_is_better is False
        assert parsed_args.training_args.bf16 is True
        assert parsed_args.training_args.report_to == []
        assert parsed_args.lazy_tokenize is True

        if quant_bits == 4:
            assert parsed_args.quant_method == "bnb", f"Expected quant_method='bnb', got {parsed_args.quant_method}"
            assert parsed_args.quant_bits == 4
            assert qcfg is not None and getattr(qcfg, "load_in_4bit", False) is True
            assert getattr(qcfg, "bnb_4bit_quant_type", None) == "nf4"
        else:
            assert qcfg is None

        # Also validate ms-swift dataset loading + Qwen3VLTemplate.encode on CPU (proves pure-text novis works!)
        ds_tr, ds_va = parsed_args.load_dataset()
        template = parsed_args.get_template()
        template.set_mode("train")
        enc_sample = template.encode(ds_tr[0])
        enc_len = len(enc_sample["input_ids"])
        enc_sup = sum(1 for lab in enc_sample["labels"] if lab != -100)
        enc_has_px = ("pixel_values" in enc_sample) and (enc_sample["pixel_values"] is not None)
        if mode == "novis":
            assert not enc_has_px, "novis dry-run unexpectedly produced pixel_values!"
        else:
            assert enc_has_px, "visual dry-run missing pixel_values!"
        assert enc_sup > 0, "dry-run sample produced 0 supervised tokens!"

        trainer_cls = TrainerFactory.get_trainer_cls(parsed_args)
        full_cmd = [str(swift_bin), "sft"] + real_cli
        summary = {
            "dry_run_passed": True,
            "mode": mode,
            "model_label": mdef["model_label"],
            "zero_gpu_enforced": True,
            "swift_executable": str(swift_bin),
            "audit_gate_passed_now": audit_ok,
            "audit_gate_status": audit_msg,
            "used_placeholder_jsonl_for_parse": used_placeholder_jsonl,
            "unknown_cli_flags": remaining,
            "resolved_model": hw.get("student_model"),
            "resolved_gpu_index": hw.get("selected_gpu_index"),
            "resolved_quant_bits": quant_bits,
            "quantization_config_active": (qcfg is not None),
            "quantization_skip_modules": getattr(qcfg, "llm_int8_skip_modules", None) if qcfg else None,
            "freeze_policy": {
                "freeze_vit": parsed_args.freeze_vit,
                "freeze_aligner": parsed_args.freeze_aligner,
                "freeze_llm": parsed_args.freeze_llm,
            },
            "max_length": parsed_args.max_length,
            "template_resolved": parsed_args.template,
            "trainer_cls": f"{trainer_cls.__module__}.{trainer_cls.__name__}",
            "dataset_encode_smoke": {
                "train_rows_loaded": len(ds_tr),
                "val_rows_loaded": len(ds_va) if ds_va is not None else 0,
                "sample0_tokens": enc_len,
                "sample0_supervised_tokens": enc_sup,
                "sample0_has_pixel_values": enc_has_px,
            },
            "packing": parsed_args.packing,
            "loss_scale": parsed_args.loss_scale,
            "lazy_tokenize": parsed_args.lazy_tokenize,
            "output_targets": {
                "checkpoint_dir": str(run_output_dir.resolve()),
                "best_lora_files": [str(p) for p in mdef["best_lora_files"]],
                "metrics_json_files": [str(p) for p in mdef["metrics_json_files"]],
                "smoke_json": str(mdef["smoke_json"]),
            },
            "real_train_env_subset": {
                k: real_env.get(k)
                for k in (
                    "CUDA_VISIBLE_DEVICES",
                    "IMAGE_MAX_TOKEN_NUM",
                    "PYTORCH_CUDA_ALLOC_CONF",
                    "USE_SWIFT_V5",
                    "USE_HF",
                    "TOKENIZERS_PARALLELISM",
                    "HF_HOME",
                    "HF_HUB_CACHE",
                    "MODELSCOPE_CACHE",
                    "HF_ENDPOINT",
                )
            },
            "exact_swift_command": " ".join(shlex.quote(x) for x in full_cmd),
        }
        print(json.dumps(summary, ensure_ascii=False, indent=2))
        return 0
    finally:
        tmp_ctx.cleanup()


def run_verify_only(
    mode: str,
    best_lora_files: List[Path],
    metrics_json_files: List[Path],
) -> int:
    """Verify trained checkpoint artifacts exist and are loadable PEFT LoRA directories."""
    errors: List[str] = []
    best_path_str = ""
    for bf in best_lora_files:
        if not bf.is_file():
            errors.append(f"Missing {bf}")
        else:
            p_str = bf.read_text(encoding="utf-8").strip()
            if not p_str:
                errors.append(f"Empty {bf}")
            elif not _is_valid_lora_dir(Path(p_str)):
                errors.append(f"Best LoRA dir invalid or missing adapter files: {p_str}")
            else:
                best_path_str = p_str

    metrics: Optional[Dict[str, Any]] = None
    for mf in metrics_json_files:
        if not mf.is_file():
            errors.append(f"Missing {mf}")
        else:
            try:
                metrics = _load_json(mf)
            except Exception as exc:
                errors.append(f"Invalid JSON in {mf}: {exc}")

    ok = len(errors) == 0
    print(json.dumps({
        "verify_passed": ok,
        "mode": mode,
        "best_lora_path": best_path_str or None,
        "best_eval_loss": (metrics or {}).get("best_eval_loss"),
        "epoch_metrics": (metrics or {}).get("epoch_metrics"),
        "errors": errors,
    }, ensure_ascii=False, indent=2))
    return 0 if ok else 1


def parse_cli() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Phase 4b: ms-swift rsLoRA / QLoRA training orchestrator (supports --mode visual | novis)."
    )
    parser.add_argument(
        "--mode",
        type=str,
        choices=("visual", "novis"),
        default="visual",
        help="Training mode: 'visual' (Model A / G4) or 'novis' (Model B / G_novis).",
    )
    parser.add_argument(
        "--max-length",
        type=int,
        default=DEFAULT_MAX_LENGTH,
        help=f"Maximum sequence length ceiling (default {DEFAULT_MAX_LENGTH}).",
    )
    parser.add_argument("--config", type=str, default=str(DEFAULT_CONFIG_PATH))
    parser.add_argument("--resolved-models", type=str, default=str(DEFAULT_RESOLVED_PATH))
    parser.add_argument("--train-file", type=str, default=None, help="Override train JSONL path")
    parser.add_argument("--val-file", type=str, default=None, help="Override val JSONL path")
    parser.add_argument("--audit-json", type=str, default=None, help="Override Phase 4a audit JSON path")
    parser.add_argument("--output-dir", type=str, default=None, help="Override checkpoint output directory")
    parser.add_argument("--best-lora-file", type=str, default=None, help="Override primary best_lora_path.txt")
    parser.add_argument("--metrics-json", type=str, default=None, help="Override primary train_metrics JSON path")
    parser.add_argument("--log-file", type=str, default=None, help="Override training log path")
    parser.add_argument("--smoke-json", type=str, default=None, help="Override smoke test output JSON path")
    parser.add_argument("--use-hf-mirror", action="store_true", help="Set HF_ENDPOINT to hf-mirror if unset")
    parser.add_argument("--dry-run", action="store_true", help="Zero-GPU CLI, env, & SftArguments validation")
    parser.add_argument("--verify-only", action="store_true", help="Verify best LoRA path and adapter files")
    parser.add_argument("--smoke-test-only", action="store_true", help="Run post-training single-sample LoRA smoke test only (uses GPU)")
    parser.add_argument("--skip-smoke-test", action="store_true", help="Skip post-training single-sample LoRA smoke test")
    return parser.parse_args()


def main() -> int:
    args = parse_cli()
    mode = str(args.mode)
    max_length = int(args.max_length)
    mdef = MODE_DEFAULTS[mode]

    config_path = Path(args.config)
    resolved_path = Path(args.resolved_models)
    train_file = Path(args.train_file) if args.train_file else Path(mdef["train_file"])
    val_file = Path(args.val_file) if args.val_file else Path(mdef["val_file"])
    audit_json = Path(args.audit_json) if args.audit_json else Path(mdef["audit_json"])
    run_output_dir = Path(args.output_dir) if args.output_dir else Path(mdef["output_dir"])
    best_lora_files = [Path(args.best_lora_file)] if args.best_lora_file else list(mdef["best_lora_files"])
    metrics_json_files = [Path(args.metrics_json)] if args.metrics_json else list(mdef["metrics_json_files"])
    log_file = Path(args.log_file) if args.log_file else Path(mdef["log_file"])
    smoke_json = Path(args.smoke_json) if args.smoke_json else Path(mdef["smoke_json"])

    if args.verify_only:
        return run_verify_only(mode, best_lora_files, metrics_json_files)

    config = _load_yaml(config_path)
    resolved = _load_json(resolved_path)

    if args.dry_run:
        return run_dry_run(
            config=config,
            resolved=resolved,
            train_file=train_file,
            val_file=val_file,
            audit_json=audit_json,
            run_output_dir=run_output_dir,
            mode=mode,
            max_length=max_length,
            use_hf_mirror=bool(args.use_hf_mirror),
        )

    if args.smoke_test_only:
        primary_best = best_lora_files[0]
        if not primary_best.is_file():
            raise FileNotFoundError(f"Best LoRA path file not found: {primary_best}")
        best_dir = Path(primary_best.read_text(encoding="utf-8").strip())
        res = run_lora_smoke_test(best_dir, val_file, config_path, resolved_path, smoke_json, mode=mode)
        return 0 if res["smoke_passed"] else 1

    # --- FULL TRAINING MODE (Wave 3 GPU execution) ---
    # 1. HARD GATE: Refuse to train unless Phase 4a loss mask audit passed for this exact mode & max_length!
    audit_ok, audit_msg, audit_data = _check_loss_mask_audit_gate(
        audit_json, expected_mode=mode, expected_max_length=max_length
    )
    if not audit_ok:
        print(f"[04b_train_lora] REFUSING TO START TRAINING ({mode}): {audit_msg}", file=sys.stderr)
        return 1

    if not resolved.get("preflight_passed", False):
        print("[04b_train_lora] REFUSING TO START TRAINING: configs/resolved_models.json preflight_passed != True", file=sys.stderr)
        return 1
    if not train_file.is_file() or train_file.stat().st_size == 0:
        print(f"[04b_train_lora] REFUSING TO START TRAINING: train file missing/empty: {train_file}", file=sys.stderr)
        return 1
    if not val_file.is_file() or val_file.stat().st_size == 0:
        print(f"[04b_train_lora] REFUSING TO START TRAINING: val file missing/empty: {val_file}", file=sys.stderr)
        return 1

    swift_bin = _resolve_swift_executable()
    env = _build_training_env(config, resolved, dry_run=False, use_hf_mirror=bool(args.use_hf_mirror))
    cli_args = build_swift_sft_cli_args(
        config, resolved, train_file, val_file, run_output_dir, mode=mode, max_length=max_length
    )
    cmd = [str(swift_bin), "sft"] + cli_args

    run_output_dir.mkdir(parents=True, exist_ok=True)
    log_file.parent.mkdir(parents=True, exist_ok=True)
    for mf in metrics_json_files:
        mf.parent.mkdir(parents=True, exist_ok=True)
    for bf in best_lora_files:
        bf.parent.mkdir(parents=True, exist_ok=True)

    print(f"[04b_train_lora] Launching ms-swift rsLoRA SFT training: {mdef['model_label']} (mode={mode})")
    print(f"[04b_train_lora] GPU           : CUDA_VISIBLE_DEVICES={env['CUDA_VISIBLE_DEVICES']}")
    print(f"[04b_train_lora] Freeze Policy : vit={mdef['freeze_vit']}, aligner={mdef['freeze_aligner']}, llm={mdef['freeze_llm']}")
    print(f"[04b_train_lora] max_length    : {max_length}")
    print(f"[04b_train_lora] Output Dir    : {run_output_dir.resolve()}")
    print(f"[04b_train_lora] Log File      : {log_file.resolve()}")
    print(f"[04b_train_lora] Command       : {' '.join(shlex.quote(x) for x in cmd)}")

    t0 = time.monotonic()
    captured_lines: List[str] = []
    with log_file.open("w", encoding="utf-8") as lf:
        lf.write(f"# Mode: {mode} ({mdef['model_label']})\n")
        lf.write(f"# Started UTC: {datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')}\n")
        lf.write(f"# Command: {' '.join(shlex.quote(x) for x in cmd)}\n\n")
        lf.flush()

        proc = subprocess.Popen(
            cmd,
            cwd=str(PROJECT_ROOT),
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            bufsize=1,
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            sys.stdout.write(line)
            sys.stdout.flush()
            lf.write(line)
            lf.flush()
            captured_lines.append(line)
        returncode = proc.wait()

    duration_s = time.monotonic() - t0
    full_log_text = "".join(captured_lines)

    if returncode != 0:
        print(f"[04b_train_lora] Training ({mode}) FAILED with exit code {returncode} after {duration_s:.1f}s.", file=sys.stderr)
        return returncode

    parsed = _parse_training_outputs(run_output_dir, full_log_text, duration_s)
    best_ckpt_str = parsed.get("best_checkpoint_path")
    if not best_ckpt_str or not _is_valid_lora_dir(Path(best_ckpt_str)):
        print(f"[04b_train_lora] ERROR: Could not locate valid best LoRA adapter in {run_output_dir}", file=sys.stderr)
        return 1

    for bf in best_lora_files:
        bf.write_text(best_ckpt_str + "\n", encoding="utf-8")

    hw = resolved.get("hardware", {}) or {}
    train_metrics = {
        "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "status": "ok",
        "mode": mode,
        "model_label": mdef["model_label"],
        "max_length": max_length,
        "freeze_policy": {
            "freeze_vit": mdef["freeze_vit"],
            "freeze_aligner": mdef["freeze_aligner"],
            "freeze_llm": mdef["freeze_llm"],
        },
        "student_model": hw.get("student_model"),
        "quant_bits": hw.get("quant_bits"),
        "selected_gpu_index": hw.get("selected_gpu_index"),
        "train_file": str(train_file.resolve()),
        "val_file": str(val_file.resolve()),
        "loss_mask_audit_json": str(audit_json.resolve()),
        "loss_mask_audit_passed": True,
        "loss_mask_audit_timestamp": (audit_data or {}).get("timestamp_utc"),
        "log_file": str(log_file.resolve()),
        "best_lora_path_files": [str(bf.resolve()) for bf in best_lora_files],
        "command": cmd,
        **parsed,
    }
    for mf in metrics_json_files:
        mf.write_text(json.dumps(train_metrics, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(f"[04b_train_lora] Training ({mode}) SUCCEEDED in {duration_s:.1f}s!")
    print(f"[04b_train_lora] Best LoRA     : {best_ckpt_str}")
    print(f"[04b_train_lora] Best Eval Loss: {parsed.get('best_eval_loss')}")
    print(f"[04b_train_lora] Peak VRAM GiB : {parsed.get('peak_gpu_vram_gib')}")
    print(f"[04b_train_lora] Metrics JSON  : {[str(mf) for mf in metrics_json_files]}")

    if not args.skip_smoke_test:
        os.environ["CUDA_VISIBLE_DEVICES"] = env["CUDA_VISIBLE_DEVICES"]
        smoke_res = run_lora_smoke_test(Path(best_ckpt_str), val_file, config_path, resolved_path, smoke_json, mode=mode)
        train_metrics["smoke_test_passed"] = smoke_res["smoke_passed"]
        train_metrics["smoke_test_json"] = str(smoke_json.resolve())
        for mf in metrics_json_files:
            mf.write_text(json.dumps(train_metrics, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        if not smoke_res["smoke_passed"]:
            print(f"[04b_train_lora] WARNING: Post-train LoRA smoke test ({mode}) did not pass!", file=sys.stderr)
            return 1

    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        sys.exit(1)
