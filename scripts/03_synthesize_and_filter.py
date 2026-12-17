#!/usr/bin/env python3
"""Phase 3: On-Policy 3D Visual Self-Correction Data Synthesis & Dual-Gate Filtering.

Pipeline stages (all idempotently checkpointed by (task_id, draft_id)):
  Stage 1 (drafts):    Local base Qwen3-VL-8B-Instruct (GPU 0 exclusive, 4-bit) samples
                       K=2 on-policy v1 drafts per task (135 train + 15 val = 300 drafts).
                       Immediately frees GPU 0 upon completion.
  Stage 2 (render_v1): Isolated CPU ProcessPoolExecutor renders all v1 drafts via
                       sandbox/render_worker.py (25s SIGKILL watchdog).
  Stage 3 (teacher):   Cross-family teacher (DeepSeek-V4.1-Flash via src/api_client.py)
                       inspects (brief, v1_code, v1 diag_4view.png, v1 probe_report) and
                       produces <visual_observation>, <edit_plan>, and repaired v2 code.
  Stage 4 (render_v2): Isolated CPU ProcessPoolExecutor renders all v2 scenes.
  Stage 5 (filter):    Dual-Gate quality filter (Hard Deterministic Gate 1 + Bidirectional
                       Cross-Family Judge Gate 2 via Qwen3-VL-32B-Instruct + <=10%
                       anti-regression TIE calibration), exporting ms-swift SFT JSONL
                       datasets and full funnel statistics. Automatically triggers K=3
                       supplementation on train tasks if len(sft_train) < 100 within budget.
"""

from __future__ import annotations

import argparse
import gc
import json
import math
import os
import re
import subprocess
import sys
import threading
import time
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import yaml

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

# Configure model cache paths BEFORE importing torch/transformers/HF
from src.local_vlm import LocalQwen3VL, configure_safe_cache_env  # noqa: E402
from src.api_client import (  # noqa: E402
    SiliconFlowAPIError,
    SiliconFlowAuthError,
    SiliconFlowBudgetExceededError,
    SiliconFlowCircuitBreakerError,
    SiliconFlowClient,
    build_multimodal_user_content,
    infer_model_family,
)
from src.probes import extract_js_code, normalized_edit_distance  # noqa: E402
from src.prompts import (  # noqa: E402
    SYSTEM_JUDGE,
    SYSTEM_TEACHER_REFINE,
    build_g0_messages,
    build_judge_prompt,
    build_sft_multiturn_record,
    build_sft_novis_record,
    build_teacher_refine_prompt,
    format_code_block,
)
from sandbox.render_worker import render_scene  # noqa: E402

DATA_DIR = PROJECT_ROOT / "data"
OUTPUTS_DIR = PROJECT_ROOT / "outputs"
SYNTH_RENDER_DIR = OUTPUTS_DIR / "renders" / "synth"
LOGS_DIR = OUTPUTS_DIR / "logs"

DRAFTS_V1_PATH = DATA_DIR / "drafts_v1.jsonl"
TEACHER_V2_PATH = DATA_DIR / "teacher_v2.jsonl"
GATE2_CACHE_PATH = DATA_DIR / "gate2_judge_cache.jsonl"
DUAL_GATE_RECORDS_PATH = DATA_DIR / "dual_gate_records.jsonl"
SFT_TRAIN_PATH = DATA_DIR / "sft_train.jsonl"
SFT_VAL_PATH = DATA_DIR / "sft_val.jsonl"
SFT_TRAIN_META_PATH = DATA_DIR / "sft_train_meta.jsonl"
SFT_VAL_META_PATH = DATA_DIR / "sft_val_meta.jsonl"
SFT_NOVIS_TRAIN_PATH = DATA_DIR / "sft_novis_train.jsonl"
SFT_NOVIS_VAL_PATH = DATA_DIR / "sft_novis_val.jsonl"
SFT_NOVIS_TRAIN_META_PATH = DATA_DIR / "sft_novis_train_meta.jsonl"
SFT_NOVIS_VAL_META_PATH = DATA_DIR / "sft_novis_val_meta.jsonl"
FUNNEL_REPORT_PATH = LOGS_DIR / "data_funnel_report.json"

_VIS_OBS_RE = re.compile(r"<visual_observation>(.*?)</visual_observation>", re.DOTALL | re.IGNORECASE)
_EDIT_PLAN_RE = re.compile(r"<edit_plan>(.*?)</edit_plan>", re.DOTALL | re.IGNORECASE)
_JSON_OBJ_RE = re.compile(r"\{.*\}", re.DOTALL)


# ---------------------------------------------------------------------------
# Generic I/O & Parsing Helpers
# ---------------------------------------------------------------------------
def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_yaml(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def load_json(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def write_json_atomic(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(path)


def read_jsonl(path: Path) -> List[Dict[str, Any]]:
    if not path.is_file():
        return []
    records: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as f:
        for line_no, raw in enumerate(f, start=1):
            s = raw.strip()
            if not s:
                continue
            try:
                records.append(json.loads(s))
            except json.JSONDecodeError as exc:
                print(f"[WARN] Ignoring malformed JSONL line {line_no} in {path.name}: {exc}", flush=True)
    return records


def write_jsonl_atomic(path: Path, records: Sequence[Dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        f.flush()
        os.fsync(f.fileno())
    tmp.replace(path)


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


def load_dotenv_if_needed(env_path: Path) -> None:
    """Load SILICONFLOW_API_KEY from .env only if not already set in os.environ."""
    if os.environ.get("SILICONFLOW_API_KEY") or not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def load_synth_tasks(max_tasks: Optional[int] = None) -> List[Dict[str, Any]]:
    train_tasks = read_jsonl(DATA_DIR / "tasks_train.jsonl")
    val_tasks = read_jsonl(DATA_DIR / "tasks_val.jsonl")
    assert len(train_tasks) == 135, f"Expected 135 train tasks, got {len(train_tasks)}"
    assert len(val_tasks) == 15, f"Expected 15 val tasks, got {len(val_tasks)}"
    all_tasks = train_tasks + val_tasks
    if max_tasks is not None:
        return all_tasks[: int(max_tasks)]
    return all_tasks


def draft_key(task_id: str, draft_id: int) -> str:
    return f"{task_id}__d{int(draft_id)}"


def render_dir_for(task_id: str, draft_id: int, version: str) -> Path:
    return SYNTH_RENDER_DIR / f"{task_id}_d{int(draft_id)}_{version}"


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


def parse_teacher_response(raw_text: str) -> Tuple[str, str, str, str]:
    """Parse teacher response into (visual_observation, edit_plan, code_js, canonical_text)."""
    text = (raw_text or "").strip()
    m_obs = _VIS_OBS_RE.search(text)
    m_plan = _EDIT_PLAN_RE.search(text)
    vis_obs = m_obs.group(1).strip() if m_obs else ""
    edit_plan = m_plan.group(1).strip() if m_plan else ""
    code_js = extract_js_code(text)

    if vis_obs and edit_plan and code_js:
        canonical = (
            f"<visual_observation>\n{vis_obs}\n</visual_observation>\n"
            f"<edit_plan>\n{edit_plan}\n</edit_plan>\n"
            f"{format_code_block(code_js)}"
        )
    else:
        canonical = text
    return vis_obs, edit_plan, code_js, canonical


def parse_judge_json(raw_text: str) -> Tuple[str, str]:
    """Parse strict JSON judge output -> (winner_raw in {'A','B','TIE','INVALID'}, reason)."""
    text = (raw_text or "").strip()
    if not text:
        return "INVALID", "empty_response"

    # Strip optional markdown code fences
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

    # Regex fallback if model had slightly broken quotes inside reason
    m_w = re.search(r'"winner"\s*:\s*"(A|B|TIE)"', cleaned, flags=re.IGNORECASE)
    if m_w:
        winner = m_w.group(1).upper()
        m_r = re.search(r'"reason"\s*:\s*"(.*)', cleaned, flags=re.DOTALL)
        reason = m_r.group(1).strip().rstrip('"} ') if m_r else ""
        return winner, reason[:400]

    return "INVALID", f"unparseable_json: {cleaned[:200]}"


def is_v1_runnable(probe: Dict[str, Any]) -> bool:
    return bool(
        probe.get("exec_ok", False)
        and probe.get("non_blank_ok", False)
        and not probe.get("has_nan", False)
        and not probe.get("timed_out", False)
    )


_CACHED_TOKENIZER: Any = None


def get_student_tokenizer(cfg: Dict[str, Any], resolved: Dict[str, Any]) -> Any:
    """Load the cached Qwen3-VL tokenizer on CPU for exact SFT sequence length checks."""
    global _CACHED_TOKENIZER
    if _CACHED_TOKENIZER is not None:
        return _CACHED_TOKENIZER
    from transformers import AutoTokenizer

    student_model_id = str((resolved.get("hardware") or {}).get("student_model") or "Qwen/Qwen3-VL-8B-Instruct")
    local_dir = ensure_student_model_available(student_model_id, cfg)
    _CACHED_TOKENIZER = AutoTokenizer.from_pretrained(local_dir, trust_remote_code=True)
    return _CACHED_TOKENIZER


def estimate_sft_tokens(tokenizer: Any, sft_record: Dict[str, Any]) -> Tuple[int, int]:
    """Return (total_sft_tokens, assistant_v2_tokens) under Qwen3-VL chat template.

    Automatically accounts for +1025 visual tokens only when `images` is present.
    """
    msgs = sft_record.get("messages") or []
    rendered = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=False)
    text_toks = len(tokenizer.encode(rendered, add_special_tokens=False))
    has_img = bool(sft_record.get("images"))
    total_toks = text_toks + (1025 if has_img else 0)
    v2_toks = len(tokenizer.encode(str(msgs[-1].get("content", "")), add_special_tokens=False)) if msgs else 0
    return int(total_toks), int(v2_toks)


def ensure_student_model_available(model_id: str, cfg: Dict[str, Any]) -> str:
    """Resolve student model locally, downloading to the configured HF/ModelScope cache if needed.

    Tries direct HuggingFace first, then hf-mirror.com, then ModelScope so downloads
    stay fast and always land on `/` (never `/data`).
    """
    cache_env = configure_safe_cache_env(cfg)
    if Path(model_id).exists():
        return str(Path(model_id).resolve())

    # Check if already cached locally in HF hub cache
    hf_hub_dir = Path(cache_env["HF_HUB_CACHE"])
    repo_cache_name = "models--" + model_id.replace("/", "--")
    repo_dir = hf_hub_dir / repo_cache_name / "snapshots"
    if repo_dir.is_dir():
        snaps = [p for p in repo_dir.iterdir() if p.is_dir() and (p / "config.json").is_file()]
        if snaps:
            # Verify weights files exist (safetensors)
            for snap in snaps:
                if list(snap.glob("*.safetensors")):
                    print(f"[MODEL] Using cached HF snapshot: {snap}", flush=True)
                    return str(snap)

    # Check ModelScope cache
    ms_dir = Path(cache_env["MODELSCOPE_CACHE"]) / "hub" / "models" / model_id
    if ms_dir.is_dir() and (ms_dir / "config.json").is_file() and list(ms_dir.glob("*.safetensors")):
        print(f"[MODEL] Using cached ModelScope snapshot: {ms_dir}", flush=True)
        return str(ms_dir)

    # Download via huggingface_hub (prefer hf-mirror if HF_ENDPOINT not set and mirror reachable, or default)
    from huggingface_hub import snapshot_download

    mirror_url = str((cfg.get("cache") or {}).get("hf_endpoint_mirror", "https://hf-mirror.com"))
    attempts = []
    if os.environ.get("HF_ENDPOINT"):
        attempts.append(("env_hf_endpoint", os.environ["HF_ENDPOINT"]))
    else:
        attempts.append(("hf_direct", None))
        attempts.append(("hf_mirror", mirror_url))

    for label, endpoint in attempts:
        try:
            print(f"[MODEL] Downloading {model_id} via {label} into {cache_env['HF_HUB_CACHE']} ...", flush=True)
            t0 = time.monotonic()
            dl_kwargs: Dict[str, Any] = {
                "repo_id": model_id,
                "cache_dir": cache_env["HF_HUB_CACHE"],
                "max_workers": 8,
            }
            if endpoint:
                dl_kwargs["endpoint"] = endpoint
            local_path = snapshot_download(**dl_kwargs)
            print(f"[MODEL] Downloaded {model_id} to {local_path} in {time.monotonic() - t0:.1f}s", flush=True)
            return str(local_path)
        except Exception as exc:
            print(f"[WARN] Download via {label} failed: {exc}", flush=True)

    # Final fallback: ModelScope into configured cache directory
    print(f"[MODEL] Falling back to ModelScope download into {cache_env['MODELSCOPE_CACHE']} ...", flush=True)
    from modelscope.hub.snapshot_download import snapshot_download as ms_download

    local_ms = ms_download(model_id, cache_dir=cache_env["MODELSCOPE_CACHE"])
    print(f"[MODEL] Downloaded {model_id} via ModelScope to {local_ms}", flush=True)
    return str(local_ms)


# ---------------------------------------------------------------------------
# Stage 1: Student On-Policy v1 Draft Generation (GPU 0 Exclusive)
# ---------------------------------------------------------------------------
def load_drafts_map() -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    for rec in read_jsonl(DRAFTS_V1_PATH):
        tid = rec.get("task_id")
        did = rec.get("draft_id")
        if tid is not None and did is not None and (rec.get("raw_output") or "").strip():
            out[draft_key(str(tid), int(did))] = rec
    return out


def _trim_generated_ids(gen_ids: Any, eos_ids: set[int], pad_id: Optional[int]) -> List[int]:
    ids = gen_ids.tolist() if hasattr(gen_ids, "tolist") else list(gen_ids)
    # Truncate at first EOS token (inclusive excluded for clean token count, or stop at eos)
    out: List[int] = []
    for tok in ids:
        if pad_id is not None and tok == pad_id and tok not in eos_ids:
            break
        if tok in eos_ids:
            break
        out.append(int(tok))
    return out


def run_stage1_student_drafts(
    tasks: List[Dict[str, Any]],
    draft_ids: Sequence[int],
    cfg: Dict[str, Any],
    resolved: Dict[str, Any],
    batch_size: int = 6,
) -> Dict[str, Dict[str, Any]]:
    existing = load_drafts_map()
    pending: List[Tuple[Dict[str, Any], int]] = []
    for did in draft_ids:
        for task in tasks:
            k = draft_key(task["task_id"], did)
            if k not in existing:
                pending.append((task, int(did)))

    print(
        f"\n[STAGE 1: Student Drafts] existing={len(existing)}, pending={len(pending)} "
        f"(draft_ids={list(draft_ids)}, batch_size={batch_size})",
        flush=True,
    )
    if not pending:
        return existing

    import torch

    hw = resolved.get("hardware") or {}
    student_model_id = str(hw.get("student_model") or "Qwen/Qwen3-VL-8B-Instruct")
    quant_bits = int(hw.get("quant_bits") or 4)
    gpu_idx = hw.get("selected_gpu_index", 0)

    gen_cfg = (cfg.get("synthesis") or {}).get("student_draft_gen") or {}
    temperature = float(gen_cfg.get("temperature", 0.7))
    top_p = float(gen_cfg.get("top_p", 0.8))
    max_new_tokens = int(gen_cfg.get("max_new_tokens", 2048))
    base_seed = int((cfg.get("project") or {}).get("seed", 42))

    # Ensure model weights are cached locally before loading
    local_model_dir = ensure_student_model_available(student_model_id, cfg)

    print(
        f"[STAGE 1] Loading {student_model_id} (quant_bits={quant_bits}, gpu={gpu_idx}, source={local_model_dir}) ...",
        flush=True,
    )
    t_load = time.monotonic()
    vlm = LocalQwen3VL(
        model_id=local_model_dir,
        quant_bits=quant_bits,
        device_index=gpu_idx,
        load_immediately=True,
    )
    print(f"[STAGE 1] Model loaded in {time.monotonic() - t_load:.1f}s.", flush=True)

    try:
        tokenizer = vlm.processor.tokenizer
        orig_padding_side = getattr(tokenizer, "padding_side", "right")
        tokenizer.padding_side = "left"
        if tokenizer.pad_token_id is None:
            tokenizer.pad_token_id = tokenizer.eos_token_id
        pad_id = int(tokenizer.pad_token_id)

        eos_cfg = getattr(vlm.model.generation_config, "eos_token_id", None)
        if isinstance(eos_cfg, (list, tuple)):
            eos_ids = {int(x) for x in eos_cfg}
        elif eos_cfg is not None:
            eos_ids = {int(eos_cfg)}
        else:
            eos_ids = {int(tokenizer.eos_token_id)} if tokenizer.eos_token_id is not None else set()

        model_device = next(vlm.model.parameters()).device

        cur_bs = max(1, int(batch_size))
        idx = 0
        done_count = 0
        total_pending = len(pending)
        t_start = time.monotonic()

        while idx < total_pending:
            chunk = pending[idx : idx + cur_bs]
            prompt_texts = [
                vlm.processor.apply_chat_template(
                    build_g0_messages(task["brief"]),
                    tokenize=False,
                    add_generation_prompt=True,
                )
                for task, _ in chunk
            ]

            # Deterministic distinct seed per (draft_id, batch index)
            chunk_seed = base_seed + chunk[0][1] * 10007 + idx * 31
            torch.manual_seed(chunk_seed)
            if torch.cuda.is_available():
                torch.cuda.manual_seed_all(chunk_seed)

            try:
                inputs = tokenizer(
                    prompt_texts,
                    padding=True,
                    return_tensors="pt",
                )
                inputs = {k: v.to(model_device) for k, v in inputs.items()}
                padded_input_len = int(inputs["input_ids"].shape[1])

                t0 = time.monotonic()
                with torch.inference_mode():
                    output_ids = vlm.model.generate(
                        **inputs,
                        max_new_tokens=max_new_tokens,
                        do_sample=True,
                        temperature=temperature,
                        top_p=top_p,
                        pad_token_id=pad_id,
                    )
                batch_latency = time.monotonic() - t0
                per_item_latency = round(batch_latency / len(chunk), 4)

                batch_gen_toks = 0
                for bi, (task, did) in enumerate(chunk):
                    p_toks = int(inputs["attention_mask"][bi].sum().item())
                    raw_gen = output_ids[bi][padded_input_len:]
                    clean_ids = _trim_generated_ids(raw_gen, eos_ids, pad_id)
                    c_toks = len(clean_ids)
                    batch_gen_toks += c_toks
                    raw_text = tokenizer.decode(clean_ids, skip_special_tokens=True)
                    code_js = extract_js_code(raw_text)

                    rec = {
                        "timestamp_utc": utc_now_iso(),
                        "task_id": task["task_id"],
                        "draft_id": int(did),
                        "split": task["split"],
                        "domain": task["domain"],
                        "student_model": student_model_id,
                        "quant_bits": quant_bits,
                        "seed": chunk_seed + bi,
                        "temperature": temperature,
                        "top_p": top_p,
                        "prompt_tokens": p_toks,
                        "completion_tokens": c_toks,
                        "latency_s": per_item_latency,
                        "batch_size": len(chunk),
                        "raw_output": raw_text,
                        "v1_code": code_js,
                    }
                    append_jsonl_locked(DRAFTS_V1_PATH, rec)
                    existing[draft_key(task["task_id"], did)] = rec

                idx += len(chunk)
                done_count += len(chunk)
                elapsed = time.monotonic() - t_start
                rate = done_count / max(elapsed, 1e-3)
                eta_s = (total_pending - done_count) / max(rate, 1e-6)
                tps = batch_gen_toks / max(batch_latency, 1e-3)
                vram_gb = torch.cuda.memory_allocated(model_device) / (1024**3) if torch.cuda.is_available() else 0.0
                print(
                    f"  [STAGE 1] {done_count:3d}/{total_pending} "
                    f"(last={chunk[-1][0]['task_id']}_d{chunk[-1][1]}) | "
                    f"bs={len(chunk)} | batch={batch_latency:.1f}s ({tps:.1f} tok/s) | "
                    f"VRAM={vram_gb:.2f}GiB | ETA={eta_s/60:.1f}m",
                    flush=True,
                )

                del inputs, output_ids
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()

            except torch.cuda.OutOfMemoryError:
                print(f"[WARN] CUDA OOM at batch_size={cur_bs}; clearing cache and halving batch_size.", flush=True)
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
                gc.collect()
                if cur_bs == 1:
                    raise
                cur_bs = max(1, cur_bs // 2)

        tokenizer.padding_side = orig_padding_side
    finally:
        print("[STAGE 1] Unloading local student VLM and releasing GPU 0 VRAM ...", flush=True)
        vlm.unload()
        del vlm
        gc.collect()
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
            torch.cuda.synchronize()
        print("[STAGE 1] GPU 0 released cleanly.", flush=True)

    return existing


# ---------------------------------------------------------------------------
# Stage 2 & Stage 4: Isolated Batch CPU Sandbox Rendering
# ---------------------------------------------------------------------------
def _render_job_worker(args_tuple: Tuple[str, str, str, int]) -> Tuple[str, Dict[str, Any]]:
    key, code_js, out_dir, timeout_s = args_tuple
    report = render_scene(
        code_js=code_js,
        output_dir=out_dir,
        task_id=key,
        timeout_s=timeout_s,
    )
    return key, report


def check_orphan_sandbox_chrome() -> int:
    """Count any lingering headless Chrome processes tied to our sandbox temp dirs."""
    try:
        out = subprocess.check_output(["ps", "-eo", "pid,args"], text=True)
        hits = [
            line for line in out.splitlines()
            if "threejs_render_" in line or ("chrome" in line.lower() and "swiftshader" in line.lower())
        ]
        return len(hits)
    except Exception:
        return -1


def run_batch_render(
    items: List[Tuple[str, int, str]],  # (task_id, draft_id, code_js)
    version: str,
    timeout_s: int = 25,
    max_workers: int = 8,
) -> Dict[str, Dict[str, Any]]:
    reports: Dict[str, Dict[str, Any]] = {}
    jobs: List[Tuple[str, str, str, int]] = []

    for task_id, draft_id, code_js in items:
        k = draft_key(task_id, draft_id)
        rdir = render_dir_for(task_id, draft_id, version)
        cached = load_valid_probe_report(rdir)
        if cached is not None:
            reports[k] = cached
        else:
            jobs.append((k, code_js or "", str(rdir), int(timeout_s)))

    print(
        f"\n[RENDER {version.upper()}] cached={len(reports)}, pending={len(jobs)} "
        f"(workers={max_workers}, timeout={timeout_s}s)",
        flush=True,
    )

    if jobs:
        t0 = time.monotonic()
        done = 0
        with ProcessPoolExecutor(max_workers=max_workers) as ex:
            futures = {ex.submit(_render_job_worker, job): job[0] for job in jobs}
            for fut in as_completed(futures):
                key = futures[fut]
                try:
                    k_ret, rep = fut.result()
                    reports[k_ret] = rep
                except Exception as exc:
                    print(f"[ERROR] Render worker exception for {key}: {exc}", flush=True)
                done += 1
                if done % 20 == 0 or done == len(jobs):
                    el = time.monotonic() - t0
                    eta = (len(jobs) - done) * (el / max(done, 1))
                    ok_so_far = sum(1 for r in reports.values() if is_v1_runnable(r))
                    print(
                        f"  [RENDER {version.upper()}] {done:3d}/{len(jobs)} "
                        f"| total_done={len(reports)} | valid_runnable={ok_so_far} "
                        f"| elapsed={el:.1f}s | ETA={eta:.0f}s",
                        flush=True,
                    )

    # Summary telemetry
    n = max(1, len(reports))
    n_exec = sum(1 for r in reports.values() if r.get("exec_ok"))
    n_nonblank = sum(1 for r in reports.values() if r.get("exec_ok") and r.get("non_blank_ok"))
    n_nan = sum(1 for r in reports.values() if r.get("has_nan"))
    n_to = sum(1 for r in reports.values() if r.get("timed_out"))
    mean_score = sum(float(r.get("probe_score", 0.0)) for r in reports.values()) / n
    orphans = check_orphan_sandbox_chrome()
    print(
        f"[RENDER {version.upper()} SUMMARY] N={len(reports)} | exec_ok={n_exec} ({100*n_exec/n:.1f}%) | "
        f"non_blank_ok={n_nonblank} ({100*n_nonblank/n:.1f}%) | has_nan={n_nan} | timed_out={n_to} | "
        f"mean_probe={mean_score:.2f} | lingering_chrome={orphans}",
        flush=True,
    )
    return reports


# ---------------------------------------------------------------------------
# Stage 3: Cross-Family Teacher Visual Repair (SiliconFlow API)
# ---------------------------------------------------------------------------
def load_teacher_map() -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    for rec in read_jsonl(TEACHER_V2_PATH):
        tid = rec.get("task_id")
        did = rec.get("draft_id")
        if tid is not None and did is not None and rec.get("status") == "ok" and (rec.get("v2_code") or "").strip():
            out[draft_key(str(tid), int(did))] = rec
    return out


def run_stage3_teacher_repair(
    tasks_by_id: Dict[str, Dict[str, Any]],
    drafts_map: Dict[str, Dict[str, Any]],
    v1_probes: Dict[str, Dict[str, Any]],
    target_keys: List[str],
    cfg: Dict[str, Any],
    resolved: Dict[str, Any],
    client: SiliconFlowClient,
    api_workers: int = 4,
) -> Dict[str, Dict[str, Any]]:
    teacher_map = load_teacher_map()
    pending_keys = [k for k in target_keys if k not in teacher_map and k in drafts_map and k in v1_probes]

    teacher_model = str((resolved.get("api") or {}).get("teacher_model") or "deepseek-ai/DeepSeek-V4.1-Flash")
    t_cfg = (cfg.get("synthesis") or {}).get("teacher_refine_gen") or {}
    temperature = float(t_cfg.get("temperature", 0.2))
    max_tokens = min(int(t_cfg.get("max_tokens", 4096)), 3200)
    tokenizer = get_student_tokenizer(cfg, resolved)
    tok_lock = threading.Lock()

    print(
        f"\n[STAGE 3: Teacher Visual Repair] model={teacher_model} | "
        f"cached={len(teacher_map)}, pending={len(pending_keys)}, workers={api_workers}, max_tokens={max_tokens}",
        flush=True,
    )
    if not pending_keys:
        return teacher_map

    write_lock = threading.Lock()
    stop_event = threading.Event()
    fatal_error: List[BaseException] = []

    def _count_qwen_toks(txt: str) -> int:
        with tok_lock:
            return len(tokenizer.encode(txt or "", add_special_tokens=False))

    def _process_one(k: str) -> Optional[Dict[str, Any]]:
        if stop_event.is_set():
            return None
        d = drafts_map[k]
        task = tasks_by_id[d["task_id"]]
        v1_probe = v1_probes[k]
        v1_dir = render_dir_for(d["task_id"], d["draft_id"], "v1")
        v1_diag = v1_dir / "diag_4view.png"

        user_text = build_teacher_refine_prompt(
            brief=task["brief"],
            v1_code=d["v1_code"],
            probe_report=v1_probe,
        )
        messages = [
            {"role": "system", "content": SYSTEM_TEACHER_REFINE},
            {
                "role": "user",
                "content": build_multimodal_user_content(text=user_text, image_paths=[v1_diag]),
            },
        ]

        call_key = f"teacher_{d['task_id']}_d{d['draft_id']}"
        res = client.chat_completion(
            model=teacher_model,
            messages=messages,
            phase="teacher_refine",
            call_key=call_key,
            temperature=temperature,
            max_tokens=max_tokens,
            enable_thinking=False,
        )
        raw_content = res["content"]
        vis_obs, edit_plan, v2_code, canonical = parse_teacher_response(raw_content)
        qwen_v2_toks = _count_qwen_toks(canonical)

        # Single defensive retry ONLY if missing mandatory tags, truncated by length, or > 2150 Qwen tokens
        format_retried = False
        bad_format = not (len(vis_obs) >= 20 and len(edit_plan) >= 15 and "buildScene" in v2_code)
        was_truncated = (res.get("finish_reason") == "length")
        too_long = (qwen_v2_toks > 2150)
        if bad_format or was_truncated or too_long:
            format_retried = True
            if too_long and not bad_format and not was_truncated:
                retry_instr = (
                    f"Your previous reply was {qwen_v2_toks} tokens (limit <= 1,800 tokens). "
                    "Condense it while keeping ALL visual fixes, grounding, framing, and interactive UI: "
                    "`<visual_observation>` 120–155 words, `<edit_plan>` 3–5 terse 1-line bullets, and "
                    "refactor `buildScene` to <=85 compact lines using helper `add()` with minimal comments. "
                    "Make sure the JS block closes cleanly with `}` and ```."
                )
            else:
                retry_instr = (
                    "Your previous reply missed one of the 3 mandatory sections "
                    "(`<visual_observation>`, `<edit_plan>`, or complete ```javascript``` `buildScene`) or was cut off. "
                    "Re-emit ONLY those exact 3 complete sections cleanly in <= 1,700 tokens total."
                )
            retry_messages = messages + [
                {"role": "assistant", "content": (raw_content or "(empty)")[:4000]},
                {"role": "user", "content": retry_instr},
            ]
            res2 = client.chat_completion(
                model=teacher_model,
                messages=retry_messages,
                phase="teacher_refine",
                call_key=f"{call_key}_fmtretry",
                temperature=temperature,
                max_tokens=2800,
                enable_thinking=False,
            )
            raw_content2 = res2["content"]
            vis_obs2, edit_plan2, v2_code2, canonical2 = parse_teacher_response(raw_content2)
            qwen_v2_toks2 = _count_qwen_toks(canonical2)
            # Adopt retry ONLY if retry completed cleanly (not truncated) and has valid 3-part format
            retry_complete = (
                res2.get("finish_reason") != "length"
                and len(vis_obs2) >= 20
                and len(edit_plan2) >= 15
                and "buildScene" in v2_code2
            )
            if retry_complete and (bad_format or was_truncated or qwen_v2_toks2 < qwen_v2_toks):
                raw_content, vis_obs, edit_plan, v2_code, canonical, qwen_v2_toks = (
                    raw_content2, vis_obs2, edit_plan2, v2_code2, canonical2, qwen_v2_toks2
                )
                fin_reason = res2.get("finish_reason")
            else:
                fin_reason = res.get("finish_reason")
            res = {
                **res2,
                "finish_reason": fin_reason,
                "prompt_tokens": res["prompt_tokens"] + res2["prompt_tokens"],
                "completion_tokens": res["completion_tokens"] + res2["completion_tokens"],
                "estimated_cost_rmb": round(res["estimated_cost_rmb"] + res2["estimated_cost_rmb"], 6),
                "latency_s": round(res["latency_s"] + res2["latency_s"], 4),
            }

        rec = {
            "timestamp_utc": utc_now_iso(),
            "task_id": d["task_id"],
            "draft_id": int(d["draft_id"]),
            "split": d["split"],
            "domain": d["domain"],
            "teacher_model": teacher_model,
            "status": "ok" if v2_code else "format_error",
            "format_retried": format_retried,
            "finish_reason": res.get("finish_reason"),
            "prompt_tokens": res["prompt_tokens"],
            "completion_tokens": res["completion_tokens"],
            "qwen_v2_tokens": qwen_v2_toks,
            "estimated_cost_rmb": res["estimated_cost_rmb"],
            "cumulative_cost_rmb": res["cumulative_cost_rmb"],
            "latency_s": res["latency_s"],
            "visual_observation": vis_obs,
            "edit_plan": edit_plan,
            "v2_code": v2_code,
            "assistant_v2_response": canonical,
            "raw_output": raw_content,
        }
        append_jsonl_locked(TEACHER_V2_PATH, rec, lock=write_lock)
        return rec

    t0 = time.monotonic()
    done = 0
    errors = 0
    with ThreadPoolExecutor(max_workers=max(1, min(4, int(api_workers)))) as ex:
        futs = {ex.submit(_process_one, k): k for k in pending_keys}
        for fut in as_completed(futs):
            k = futs[fut]
            try:
                rec = fut.result()
                if rec is not None:
                    teacher_map[k] = rec
            except (SiliconFlowAuthError, SiliconFlowBudgetExceededError, SiliconFlowCircuitBreakerError) as fatal:
                stop_event.set()
                fatal_error.append(fatal)
                print(f"[FATAL API STOP] {fatal}", flush=True)
                for pf in futs:
                    pf.cancel()
                break
            except Exception as exc:
                errors += 1
                print(f"[WARN] Teacher repair failed for {k}: {exc}", flush=True)
            done += 1
            if done % 15 == 0 or done == len(pending_keys):
                el = time.monotonic() - t0
                eta = (len(pending_keys) - done) * (el / max(done, 1))
                print(
                    f"  [STAGE 3] {done:3d}/{len(pending_keys)} | ok={len(teacher_map)} | "
                    f"errs={errors} | cost=¥{client.cumulative_cost_rmb:.3f} | "
                    f"elapsed={el:.1f}s | ETA={eta:.0f}s",
                    flush=True,
                )

    if fatal_error:
        raise fatal_error[0]

    return teacher_map


# ---------------------------------------------------------------------------
# Stage 5: Dual-Gate Filtering & ms-swift SFT Export
# ---------------------------------------------------------------------------
def load_gate2_cache() -> Dict[str, Dict[str, Any]]:
    out: Dict[str, Dict[str, Any]] = {}
    for rec in read_jsonl(GATE2_CACHE_PATH):
        ck = rec.get("cache_key")
        if ck and rec.get("winner_raw") in {"A", "B", "TIE"}:
            out[str(ck)] = rec
    return out


def evaluate_gate1(
    v1_code: str,
    v1_probe: Dict[str, Any],
    teacher_rec: Optional[Dict[str, Any]],
    v2_probe: Optional[Dict[str, Any]],
    g1_cfg: Dict[str, Any],
) -> Dict[str, Any]:
    min_delta_ok = float(g1_cfg.get("min_probe_delta_when_v1_ok", -2.0))
    min_edit_dist = float(g1_cfg.get("min_edit_distance", 0.05))
    min_mesh_ratio = float(g1_cfg.get("min_mesh_ratio", 0.5))
    min_crash_score = float(g1_cfg.get("min_probe_score_when_v1_crashed", 60.0))

    v1_ok = is_v1_runnable(v1_probe)
    v1_score = float(v1_probe.get("probe_score", 0.0))
    v1_meshes = int(v1_probe.get("mesh_count", 0))

    if not teacher_rec:
        return {"passed": False, "category": "drop", "reason": "missing_teacher_output", "edit_distance": 0.0}

    vis_obs = (teacher_rec.get("visual_observation") or "").strip()
    edit_plan = (teacher_rec.get("edit_plan") or "").strip()
    v2_code = (teacher_rec.get("v2_code") or "").strip()
    edit_dist = normalized_edit_distance(v1_code, v2_code)

    if len(vis_obs) < 20 or len(edit_plan) < 15 or "buildScene" not in v2_code:
        return {"passed": False, "category": "drop", "reason": "missing_required_3part_format", "edit_distance": edit_dist}

    if not v2_probe:
        return {"passed": False, "category": "drop", "reason": "missing_v2_probe", "edit_distance": edit_dist}
    if not v2_probe.get("exec_ok", False):
        return {"passed": False, "category": "drop", "reason": "v2_exec_fail", "edit_distance": edit_dist}
    if not v2_probe.get("non_blank_ok", False):
        return {"passed": False, "category": "drop", "reason": "v2_blank_render", "edit_distance": edit_dist}
    if v2_probe.get("has_nan", False):
        return {"passed": False, "category": "drop", "reason": "v2_has_nan", "edit_distance": edit_dist}

    v2_score = float(v2_probe.get("probe_score", 0.0))
    v2_meshes = int(v2_probe.get("mesh_count", 0))

    if not v1_ok:
        if v2_score >= min_crash_score:
            return {
                "passed": True,
                "category": "v1_crash_recovery",
                "reason": "pass_v1_crash_recovery",
                "edit_distance": edit_dist,
            }
        return {
            "passed": False,
            "category": "drop",
            "reason": f"v1_crash_v2_score_lt_{min_crash_score:.0f}",
            "edit_distance": edit_dist,
        }

    # Runnable v1 branch
    if v2_score < v1_score + min_delta_ok:
        return {"passed": False, "category": "drop", "reason": "probe_score_regression", "edit_distance": edit_dist}
    if edit_dist < min_edit_dist:
        return {"passed": False, "category": "drop", "reason": "edit_distance_too_small", "edit_distance": edit_dist}
    if v1_meshes > 0 and v2_meshes < min_mesh_ratio * v1_meshes:
        return {"passed": False, "category": "drop", "reason": "mesh_count_shrinkage", "edit_distance": edit_dist}

    return {
        "passed": True,
        "category": "runnable_v1_candidate",
        "reason": "pass_gate1_to_gate2",
        "edit_distance": edit_dist,
    }


def run_stage5_dual_gate_and_export(
    tasks_by_id: Dict[str, Dict[str, Any]],
    drafts_map: Dict[str, Dict[str, Any]],
    v1_probes: Dict[str, Dict[str, Any]],
    teacher_map: Dict[str, Dict[str, Any]],
    v2_probes: Dict[str, Dict[str, Any]],
    target_keys: List[str],
    cfg: Dict[str, Any],
    resolved: Dict[str, Any],
    client: SiliconFlowClient,
    api_workers: int = 4,
    max_sft_tokens: int = 7600,
    max_v2_tokens: int = 3800,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Any]]:
    synth_cfg = cfg.get("synthesis") or {}
    g1_cfg = synth_cfg.get("gate1") or {}
    g2_cfg = synth_cfg.get("gate2") or {}
    tie_min_v1 = float(g2_cfg.get("tie_calibration_min_v1_probe", 85.0))
    tie_max_ratio = float(g2_cfg.get("tie_calibration_max_ratio", 0.10))

    api_res = resolved.get("api") or {}
    teacher_model = str(api_res.get("teacher_model") or "deepseek-ai/DeepSeek-V4.1-Flash")
    judge_model = str(api_res.get("main_judge_model") or "Qwen/Qwen3-VL-32B-Instruct")
    assert infer_model_family(teacher_model) != infer_model_family(judge_model), (
        f"Cross-family isolation violated: teacher={teacher_model}, judge={judge_model}"
    )

    # 1. Evaluate Gate 1 across all target_keys (Section 4 ceiling: max_length=7680 -> filter<=7600)
    tokenizer = get_student_tokenizer(cfg, resolved)
    max_sft_length = int(max_sft_tokens)
    max_v2_tokens = int(max_v2_tokens)

    gate1_results: Dict[str, Dict[str, Any]] = {}
    gate2_candidates: List[str] = []
    sft_tok_by_key: Dict[str, Tuple[int, int]] = {}
    for k in target_keys:
        if k not in drafts_map or k not in v1_probes:
            continue
        g1 = evaluate_gate1(
            v1_code=drafts_map[k]["v1_code"],
            v1_probe=v1_probes[k],
            teacher_rec=teacher_map.get(k),
            v2_probe=v2_probes.get(k),
            g1_cfg=g1_cfg,
        )
        if g1["passed"]:
            d = drafts_map[k]
            t_rec = teacher_map[k]
            tmp_sft = build_sft_multiturn_record(
                brief=tasks_by_id[d["task_id"]]["brief"],
                v1_code=d["v1_code"],
                probe_report=v1_probes[k],
                assistant_v2_response=t_rec["assistant_v2_response"],
                image_path="/tmp/placeholder.png",
                meta=None,
            )
            tot_toks, v2_toks = estimate_sft_tokens(tokenizer, tmp_sft)
            sft_tok_by_key[k] = (tot_toks, v2_toks)
            if tot_toks > max_sft_length:
                g1 = {
                    **g1,
                    "passed": False,
                    "category": "drop",
                    "reason": f"sft_seq_exceeds_{max_sft_length}_tokens",
                }
            elif v2_toks > max_v2_tokens:
                g1 = {
                    **g1,
                    "passed": False,
                    "category": "drop",
                    "reason": f"assistant_v2_exceeds_{max_v2_tokens}_tokens",
                }
        gate1_results[k] = g1
        if g1["passed"] and g1["category"] == "runnable_v1_candidate":
            gate2_candidates.append(k)

    n_g1_crash = sum(1 for g in gate1_results.values() if g["passed"] and g["category"] == "v1_crash_recovery")
    n_g1_fail = sum(1 for g in gate1_results.values() if not g["passed"])
    print(
        f"\n[STAGE 5: Gate 1 Summary] total={len(gate1_results)} | "
        f"to_gate2={len(gate2_candidates)} | v1_crash_recovery={n_g1_crash} | gate1_drop={n_g1_fail}",
        flush=True,
    )

    # 2. Evaluate Gate 2 (Bidirectional AB & BA calls) for all gate2_candidates
    g2_cache = load_gate2_cache()
    g2_jobs: List[Tuple[str, str]] = []  # (draft_key, order)
    for k in gate2_candidates:
        for order in ("AB", "BA"):
            ck = f"{k}__{order}"
            if ck not in g2_cache:
                g2_jobs.append((k, order))

    print(
        f"[STAGE 5: Gate 2 Bidirectional Judge] model={judge_model} | "
        f"cached_calls={len(gate2_candidates)*2 - len(g2_jobs)}, pending_calls={len(g2_jobs)}",
        flush=True,
    )

    if g2_jobs:
        write_lock = threading.Lock()
        stop_event = threading.Event()
        fatal_error: List[BaseException] = []

        def _judge_one(k: str, order: str) -> Optional[Dict[str, Any]]:
            if stop_event.is_set():
                return None
            d = drafts_map[k]
            task = tasks_by_id[d["task_id"]]
            v1_dir = render_dir_for(d["task_id"], d["draft_id"], "v1")
            v2_dir = render_dir_for(d["task_id"], d["draft_id"], "v2")

            v1_imgs = [v1_dir / "clean_hero.png", v1_dir / "diag_4view.png"]
            v2_imgs = [v2_dir / "clean_hero.png", v2_dir / "diag_4view.png"]
            imgs = (v1_imgs + v2_imgs) if order == "AB" else (v2_imgs + v1_imgs)

            prompt = build_judge_prompt(task["brief"])
            messages = [
                {"role": "system", "content": SYSTEM_JUDGE},
                {"role": "user", "content": build_multimodal_user_content(text=prompt, image_paths=imgs)},
            ]

            call_key = f"gate2_{d['task_id']}_d{d['draft_id']}_{order}"
            res = client.chat_completion(
                model=judge_model,
                messages=messages,
                phase="gate2_judge",
                call_key=call_key,
                temperature=0.0,
                max_tokens=512,
                enable_thinking=False,
            )
            winner_raw, reason = parse_judge_json(res["content"])

            if winner_raw == "INVALID":
                res2 = client.chat_completion(
                    model=judge_model,
                    messages=messages
                    + [
                        {"role": "assistant", "content": res["content"] or "(empty)"},
                        {
                            "role": "user",
                            "content": 'Return ONLY valid raw JSON with keys "winner" ("A"|"B"|"TIE") and "reason".',
                        },
                    ],
                    phase="gate2_judge",
                    call_key=f"{call_key}_jsonretry",
                    temperature=0.0,
                    max_tokens=256,
                    enable_thinking=False,
                )
                winner_raw, reason = parse_judge_json(res2["content"])

            if order == "AB":
                mapped = {"A": "v1", "B": "v2", "TIE": "TIE"}.get(winner_raw, "INVALID")
            else:
                mapped = {"A": "v2", "B": "v1", "TIE": "TIE"}.get(winner_raw, "INVALID")

            ck = f"{k}__{order}"
            rec = {
                "timestamp_utc": utc_now_iso(),
                "cache_key": ck,
                "task_id": d["task_id"],
                "draft_id": int(d["draft_id"]),
                "order": order,
                "judge_model": judge_model,
                "winner_raw": winner_raw,
                "winner_mapped": mapped,
                "reason": reason,
                "prompt_tokens": res["prompt_tokens"],
                "completion_tokens": res["completion_tokens"],
                "estimated_cost_rmb": res["estimated_cost_rmb"],
                "latency_s": res["latency_s"],
            }
            append_jsonl_locked(GATE2_CACHE_PATH, rec, lock=write_lock)
            return rec

        t0 = time.monotonic()
        done = 0
        errs = 0
        with ThreadPoolExecutor(max_workers=max(1, min(4, int(api_workers)))) as ex:
            futs = {ex.submit(_judge_one, k, order): (k, order) for k, order in g2_jobs}
            for fut in as_completed(futs):
                k, order = futs[fut]
                try:
                    rec = fut.result()
                    if rec is not None:
                        g2_cache[rec["cache_key"]] = rec
                except (SiliconFlowAuthError, SiliconFlowBudgetExceededError, SiliconFlowCircuitBreakerError) as fatal:
                    stop_event.set()
                    fatal_error.append(fatal)
                    print(f"[FATAL API STOP] {fatal}", flush=True)
                    for pf in futs:
                        pf.cancel()
                    break
                except Exception as exc:
                    errs += 1
                    print(f"[WARN] Gate 2 judge failed for {k}_{order}: {exc}", flush=True)
                done += 1
                if done % 25 == 0 or done == len(g2_jobs):
                    el = time.monotonic() - t0
                    eta = (len(g2_jobs) - done) * (el / max(done, 1))
                    print(
                        f"  [STAGE 5 Gate 2] {done:3d}/{len(g2_jobs)} | errs={errs} | "
                        f"cost=¥{client.cumulative_cost_rmb:.3f} | elapsed={el:.1f}s | ETA={eta:.0f}s",
                        flush=True,
                    )

        if fatal_error:
            raise fatal_error[0]

    # 3. Combine Gate 1 + Gate 2 decisions & enforce <=10% anti-regression TIE calibration quota
    dual_records: List[Dict[str, Any]] = []
    per_split_base_keep: Dict[str, List[Dict[str, Any]]] = {"train": [], "val": []}
    per_split_tie_cands: Dict[str, List[Dict[str, Any]]] = {"train": [], "val": []}

    for k in target_keys:
        if k not in gate1_results:
            continue
        d = drafts_map[k]
        split = d["split"]
        v1_p = v1_probes[k]
        v2_p = v2_probes.get(k) or {}
        g1 = gate1_results[k]

        ab = g2_cache.get(f"{k}__AB")
        ba = g2_cache.get(f"{k}__BA")
        ab_map = ab["winner_mapped"] if ab else None
        ba_map = ba["winner_mapped"] if ba else None

        keep = False
        verdict = "drop"
        drop_reason = g1["reason"]

        if g1["passed"]:
            if g1["category"] == "v1_crash_recovery":
                keep = True
                verdict = "v1_crash_recovery"
                drop_reason = ""
            else:
                if ab_map == "v2" and ba_map == "v2":
                    keep = True
                    verdict = "v2_consistent_win"
                    drop_reason = ""
                elif ab_map == "TIE" and ba_map == "TIE":
                    v1_sc = float(v1_p.get("probe_score", 0.0))
                    v2_sc = float(v2_p.get("probe_score", 0.0))
                    no_float_reg = len(v2_p.get("floating_groups") or []) <= len(v1_p.get("floating_groups") or [])
                    no_clip_reg = len(v2_p.get("clipping_pairs") or []) <= len(v1_p.get("clipping_pairs") or [])
                    if v1_sc >= tie_min_v1 and v2_sc >= v1_sc and no_float_reg and no_clip_reg:
                        verdict = "tie_calibration_candidate"
                        drop_reason = ""
                    else:
                        verdict = "drop"
                        drop_reason = "gate2_tie_ineligible_for_calibration"
                elif ab_map == "v1" and ba_map == "v1":
                    verdict = "drop"
                    drop_reason = "gate2_v1_consistent_win"
                elif ab_map in {"INVALID", None} or ba_map in {"INVALID", None}:
                    verdict = "drop"
                    drop_reason = "gate2_judge_invalid"
                else:
                    verdict = "drop"
                    drop_reason = "gate2_swap_disagree"

        rec = {
            "key": k,
            "task_id": d["task_id"],
            "draft_id": int(d["draft_id"]),
            "split": split,
            "domain": d["domain"],
            "v1_exec_ok": bool(v1_p.get("exec_ok", False)),
            "v1_runnable": is_v1_runnable(v1_p),
            "v1_probe_score": float(v1_p.get("probe_score", 0.0)),
            "v1_mesh_count": int(v1_p.get("mesh_count", 0)),
            "v2_exec_ok": bool(v2_p.get("exec_ok", False)),
            "v2_runnable": is_v1_runnable(v2_p) if v2_p else False,
            "v2_probe_score": float(v2_p.get("probe_score", 0.0)) if v2_p else 0.0,
            "v2_mesh_count": int(v2_p.get("mesh_count", 0)) if v2_p else 0,
            "edit_distance": float(g1["edit_distance"]),
            "gate1_passed": bool(g1["passed"]),
            "gate1_reason": g1["reason"],
            "gate2_ab_raw": ab["winner_raw"] if ab else None,
            "gate2_ab_mapped": ab_map,
            "gate2_ba_raw": ba["winner_raw"] if ba else None,
            "gate2_ba_mapped": ba_map,
            "keep": keep,
            "gate2_verdict": verdict,
            "drop_reason": drop_reason,
        }
        dual_records.append(rec)
        if keep:
            per_split_base_keep[split].append(rec)
        elif verdict == "tie_calibration_candidate":
            per_split_tie_cands[split].append(rec)

    # Apply strict <=10% anti-regression TIE calibration quota per split
    for split in ("train", "val"):
        base_n = len(per_split_base_keep[split])
        cands = per_split_tie_cands[split]
        # tie_kept / (base_n + tie_kept) <= tie_max_ratio  ==>  tie_kept <= floor(base_n * r / (1 - r))
        max_tie = int(math.floor(base_n * tie_max_ratio / max(1e-6, 1.0 - tie_max_ratio)))
        cands.sort(key=lambda r: (-r["v2_probe_score"], -r["v1_probe_score"], r["task_id"], r["draft_id"]))
        for idx, rec in enumerate(cands):
            if idx < max_tie:
                rec["keep"] = True
                rec["gate2_verdict"] = "tie_calibration"
                rec["drop_reason"] = ""
            else:
                rec["keep"] = False
                rec["gate2_verdict"] = "drop"
                rec["drop_reason"] = "tie_calibration_quota_exceeded"

    write_jsonl_atomic(DUAL_GATE_RECORDS_PATH, dual_records)

    # 4. Build and export matched Visual SFT (Model A) + No-Vision SFT (Model B) JSONLs
    sft_by_split: Dict[str, List[Dict[str, Any]]] = {"train": [], "val": []}
    novis_by_split: Dict[str, List[Dict[str, Any]]] = {"train": [], "val": []}
    meta_by_split: Dict[str, List[Dict[str, Any]]] = {"train": [], "val": []}

    for rec in dual_records:
        if not rec["keep"]:
            continue
        k = rec["key"]
        d = drafts_map[k]
        t_rec = teacher_map[k]
        task = tasks_by_id[d["task_id"]]
        v1_p = v1_probes[k]
        v1_diag_abs = str((render_dir_for(d["task_id"], d["draft_id"], "v1") / "diag_4view.png").resolve())

        meta = {
            "task_id": str(rec["task_id"]),
            "draft_id": int(rec["draft_id"]),
            "domain": str(rec["domain"]),
            "v1_exec_ok": bool(rec["v1_exec_ok"]),
            "v1_probe_score": float(rec["v1_probe_score"]),
            "v2_probe_score": float(rec["v2_probe_score"]),
            "edit_distance": float(rec["edit_distance"]),
            "gate2_verdict": str(rec["gate2_verdict"]),
        }
        sft_rec = build_sft_multiturn_record(
            brief=task["brief"],
            v1_code=d["v1_code"],
            probe_report=v1_p,
            assistant_v2_response=t_rec["assistant_v2_response"],
            image_path=v1_diag_abs,
            meta=meta,
        )
        novis_rec = build_sft_novis_record(
            brief=task["brief"],
            v1_code=d["v1_code"],
            probe_report=v1_p,
            teacher_record=t_rec,
        )
        sft_by_split[rec["split"]].append(sft_rec)
        novis_by_split[rec["split"]].append(novis_rec)
        meta_by_split[rec["split"]].append({"split": rec["split"], **meta})

    write_jsonl_atomic(SFT_TRAIN_PATH, sft_by_split["train"])
    write_jsonl_atomic(SFT_VAL_PATH, sft_by_split["val"])
    write_jsonl_atomic(SFT_TRAIN_META_PATH, meta_by_split["train"])
    write_jsonl_atomic(SFT_VAL_META_PATH, meta_by_split["val"])
    write_jsonl_atomic(SFT_NOVIS_TRAIN_PATH, novis_by_split["train"])
    write_jsonl_atomic(SFT_NOVIS_VAL_PATH, novis_by_split["val"])
    write_jsonl_atomic(SFT_NOVIS_TRAIN_META_PATH, meta_by_split["train"])
    write_jsonl_atomic(SFT_NOVIS_VAL_META_PATH, meta_by_split["val"])

    # Strict 1:1 programmatic verification of Visual vs No-Vision exported datasets
    for split_name, vis_path, nov_path in (
        ("train", SFT_TRAIN_PATH, SFT_NOVIS_TRAIN_PATH),
        ("val", SFT_VAL_PATH, SFT_NOVIS_VAL_PATH),
    ):
        vis_rows = sft_by_split[split_name]
        nov_rows = novis_by_split[split_name]
        assert len(vis_rows) == len(nov_rows), f"{split_name}: len mismatch {len(vis_rows)} vs {len(nov_rows)}"
        raw_nov_text = nov_path.read_text(encoding="utf-8")
        assert '"images"' not in raw_nov_text, f"{nov_path.name} contains forbidden 'images' key!"
        assert "<image>" not in raw_nov_text, f"{nov_path.name} contains forbidden '<image>' tag!"
        assert "<visual_observation>" not in raw_nov_text.lower(), (
            f"{nov_path.name} contains forbidden '<visual_observation>' tag!"
        )
        for idx, (vr, nr) in enumerate(zip(vis_rows, nov_rows)):
            assert set(nr.keys()) == {"messages"}, f"{split_name}[{idx}] novis keys={set(nr.keys())}"
            assert len(vr["messages"]) == 5 and len(nr["messages"]) == 5
            assert vr["messages"][1]["content"] == nr["messages"][1]["content"], f"{split_name}[{idx}] brief mismatch"
            assert vr["messages"][2]["content"] == nr["messages"][2]["content"], f"{split_name}[{idx}] v1 code mismatch"
            v2_vis_code = extract_js_code(vr["messages"][4]["content"])
            v2_nov_code = extract_js_code(nr["messages"][4]["content"])
            assert v2_vis_code == v2_nov_code and "buildScene" in v2_nov_code, (
                f"{split_name}[{idx}] v2 code mismatch between visual and novis"
            )
            assert "<edit_plan>" in nr["messages"][4]["content"] and "</edit_plan>" in nr["messages"][4]["content"], (
                f"{split_name}[{idx}] novis assistant missing <edit_plan>"
            )

    # 5. Build comprehensive data funnel report
    def _summarize_split(recs: List[Dict[str, Any]]) -> Dict[str, Any]:
        n_tot = len(recs)
        n_v1_run = sum(1 for r in recs if r["v1_runnable"])
        n_v1_crash = n_tot - n_v1_run
        n_v2_run = sum(1 for r in recs if r["v2_runnable"])
        n_g1_pass = sum(1 for r in recs if r["gate1_passed"])
        kept = [r for r in recs if r["keep"]]
        verdicts = Counter(r["gate2_verdict"] for r in kept)
        drops = Counter(r["drop_reason"] for r in recs if not r["keep"])
        dom_kept = Counter(r["domain"] for r in kept)
        n_unique_tasks = len({r["task_id"] for r in kept})

        def _mean(vals: List[float]) -> float:
            return round(sum(vals) / len(vals), 2) if vals else 0.0

        return {
            "total_drafts": n_tot,
            "v1_runnable": n_v1_run,
            "v1_crashed_or_blank": n_v1_crash,
            "v2_runnable": n_v2_run,
            "gate1_passed": n_g1_pass,
            "gate1_pass_rate": round(n_g1_pass / max(1, n_tot), 4),
            "kept_total": len(kept),
            "net_retention_rate": round(len(kept) / max(1, n_tot), 4),
            "kept_unique_tasks": n_unique_tasks,
            "kept_by_verdict": dict(verdicts),
            "kept_by_domain": dict(dom_kept),
            "drop_reasons": dict(drops),
            "all_v1_probe_mean": _mean([r["v1_probe_score"] for r in recs]),
            "all_v2_probe_mean": _mean([r["v2_probe_score"] for r in recs]),
            "kept_v1_probe_mean": _mean([r["v1_probe_score"] for r in kept]),
            "kept_v2_probe_mean": _mean([r["v2_probe_score"] for r in kept]),
            "kept_edit_distance_mean": _mean([r["edit_distance"] for r in kept]),
        }

    train_recs = [r for r in dual_records if r["split"] == "train"]
    val_recs = [r for r in dual_records if r["split"] == "val"]

    # Summarize API usage ledger by phase
    ledger_by_phase: Dict[str, Dict[str, Any]] = defaultdict(
        lambda: {"calls_ok": 0, "calls_err": 0, "prompt_tokens": 0, "completion_tokens": 0, "cost_rmb": 0.0}
    )
    ledger_path = OUTPUTS_DIR / "api_usage_ledger.jsonl"
    for row in read_jsonl(ledger_path):
        ph = str(row.get("phase", "unknown"))
        st = ledger_by_phase[ph]
        if row.get("status") == "ok":
            st["calls_ok"] += 1
        else:
            st["calls_err"] += 1
        st["prompt_tokens"] += int(row.get("prompt_tokens", 0))
        st["completion_tokens"] += int(row.get("completion_tokens", 0))
        st["cost_rmb"] = round(st["cost_rmb"] + float(row.get("estimated_cost_rmb", 0.0)), 6)

    # Compute token length stats for exported Visual & No-Vision SFT train/val
    def _tok_stats(records: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not records:
            return {"count": 0}
        totals, v2s = [], []
        for r in records:
            t_all, t_v2 = estimate_sft_tokens(tokenizer, r)
            totals.append(t_all)
            v2s.append(t_v2)
        totals.sort()
        v2s.sort()
        n = len(totals)
        return {
            "count": n,
            "total_min": totals[0],
            "total_mean": round(sum(totals) / n, 1),
            "total_p95": totals[min(n - 1, int(n * 0.95))],
            "total_p99": totals[min(n - 1, int(n * 0.99))],
            "total_max": totals[-1],
            "assistant_v2_mean": round(sum(v2s) / n, 1),
            "assistant_v2_max": v2s[-1],
            "over_6144_count": sum(1 for x in totals if x > 6144),
            "over_7680_count": sum(1 for x in totals if x > 7680),
        }

    train_tok_stats = _tok_stats(sft_by_split["train"])
    val_tok_stats = _tok_stats(sft_by_split["val"])
    novis_train_tok_stats = _tok_stats(novis_by_split["train"])
    novis_val_tok_stats = _tok_stats(novis_by_split["val"])
    assert train_tok_stats.get("over_7680_count", 0) == 0, "sft_train has rows > 7680!"
    assert val_tok_stats.get("over_7680_count", 0) == 0, "sft_val has rows > 7680!"
    assert novis_train_tok_stats.get("over_7680_count", 0) == 0, "sft_novis_train has rows > 7680!"
    assert novis_val_tok_stats.get("over_7680_count", 0) == 0, "sft_novis_val has rows > 7680!"

    funnel = {
        "timestamp_utc": utc_now_iso(),
        "length_refinement": {
            "previous_filter_ceiling": 6080,
            "previous_train_kept": 147,
            "previous_val_kept": 15,
            "new_training_max_length": 7680,
            "new_filter_ceiling": max_sft_length,
            "new_max_v2_tokens": max_v2_tokens,
            "recovered_train_rows": len(sft_by_split["train"]) - 147,
            "recovered_val_rows": len(sft_by_split["val"]) - 15,
            "extra_drafts_or_teacher_calls": 0,
        },
        "models": {
            "student_model": (resolved.get("hardware") or {}).get("student_model"),
            "student_quant_bits": (resolved.get("hardware") or {}).get("quant_bits"),
            "teacher_model": teacher_model,
            "main_judge_model": judge_model,
            "cross_family_verified": infer_model_family(teacher_model) != infer_model_family(judge_model),
        },
        "overall": _summarize_split(dual_records),
        "train": _summarize_split(train_recs),
        "val": _summarize_split(val_recs),
        "sft_token_stats": {
            "train": train_tok_stats,
            "val": val_tok_stats,
            "novis_train": novis_train_tok_stats,
            "novis_val": novis_val_tok_stats,
        },
        "novis_parity_verified": {
            "train_exact_1to1_count": len(novis_by_split["train"]),
            "val_exact_1to1_count": len(novis_by_split["val"]),
            "zero_images_key_or_tag": True,
            "zero_visual_observation_tag": True,
        },
        "api_ledger_summary": {
            "cumulative_cost_rmb": round(client.cumulative_cost_rmb, 4),
            "budget_limit_rmb": client.budget_limit_rmb,
            "by_phase": dict(ledger_by_phase),
        },
        "artifacts": {
            "drafts_v1": str(DRAFTS_V1_PATH),
            "teacher_v2": str(TEACHER_V2_PATH),
            "dual_gate_records": str(DUAL_GATE_RECORDS_PATH),
            "sft_train": str(SFT_TRAIN_PATH),
            "sft_val": str(SFT_VAL_PATH),
            "sft_train_meta": str(SFT_TRAIN_META_PATH),
            "sft_val_meta": str(SFT_VAL_META_PATH),
            "sft_novis_train": str(SFT_NOVIS_TRAIN_PATH),
            "sft_novis_val": str(SFT_NOVIS_VAL_PATH),
            "sft_novis_train_meta": str(SFT_NOVIS_TRAIN_META_PATH),
            "sft_novis_val_meta": str(SFT_NOVIS_VAL_META_PATH),
        },
    }
    write_json_atomic(FUNNEL_REPORT_PATH, funnel)
    return sft_by_split["train"], sft_by_split["val"], funnel


# ---------------------------------------------------------------------------
# Main Orchestrator
# ---------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(description="Phase 3: On-Policy 3D Visual Self-Correction Data Synthesis")
    parser.add_argument(
        "--stage",
        choices=["all", "drafts", "render_v1", "teacher", "render_v2", "filter"],
        default="all",
        help="Run a specific sub-stage or the complete end-to-end pipeline.",
    )
    parser.add_argument("--batch-size", type=int, default=6, help="Batch size for text-only Stage 1 student v1 drafts.")
    parser.add_argument("--render-workers", type=int, default=8, help="Parallel CPU render worker processes.")
    parser.add_argument("--api-workers", type=int, default=4, help="Parallel SiliconFlow API worker threads (<=4).")
    parser.add_argument("--drafts-per-task", type=int, default=None, help="Override K drafts per task (default from YAML: 2).")
    parser.add_argument("--max-tasks", type=int, default=None, help="Optional cap on tasks for quick smoke testing.")
    parser.add_argument("--max-sft-tokens", type=int, default=7600, help="Stage 5 SFT total token ceiling (for max_length=7680).")
    parser.add_argument("--max-v2-tokens", type=int, default=3800, help="Stage 5 Turn-2 assistant token ceiling.")
    args = parser.parse_args()

    cfg = load_yaml(PROJECT_ROOT / "configs" / "experiment_config.yaml")
    resolved = load_json(PROJECT_ROOT / "configs" / "resolved_models.json")
    assert resolved.get("preflight_passed") is True, "configs/resolved_models.json preflight_passed is not True!"

    configure_safe_cache_env(cfg)
    load_dotenv_if_needed(PROJECT_ROOT / ".env")

    synth_cfg = cfg.get("synthesis") or {}
    k_drafts = int(args.drafts_per_task or synth_cfg.get("drafts_per_task", 2))
    min_train_samples = int(synth_cfg.get("min_sft_train_samples", 100))
    render_timeout_s = int((cfg.get("sandbox") or {}).get("render_timeout_s", 25))

    tasks = load_synth_tasks(max_tasks=args.max_tasks)
    tasks_by_id = {t["task_id"]: t for t in tasks}
    draft_ids = list(range(k_drafts))
    target_keys = [draft_key(t["task_id"], did) for did in draft_ids for t in tasks]

    print(
        f"=== Phase 3 Synthesis Pipeline ===\n"
        f"  stage={args.stage} | tasks={len(tasks)} | K={k_drafts} | target_drafts={len(target_keys)}\n"
        f"  HF_HOME={os.environ.get('HF_HOME')} | IMAGE_MAX_TOKEN_NUM={os.environ.get('IMAGE_MAX_TOKEN_NUM')}",
        flush=True,
    )

    def _run_pipeline_for_keys(
        run_tasks: List[Dict[str, Any]],
        run_draft_ids: Sequence[int],
        all_target_keys: List[str],
        stage_mode: str,
    ) -> Optional[Tuple[List[Dict[str, Any]], List[Dict[str, Any]], Dict[str, Any]]]:
        # Stage 1
        if stage_mode in ("all", "drafts"):
            drafts_map = run_stage1_student_drafts(
                tasks=run_tasks,
                draft_ids=run_draft_ids,
                cfg=cfg,
                resolved=resolved,
                batch_size=args.batch_size,
            )
        else:
            drafts_map = load_drafts_map()

        if stage_mode == "drafts":
            return None

        # Stage 2
        v1_items = [
            (drafts_map[k]["task_id"], drafts_map[k]["draft_id"], drafts_map[k]["v1_code"])
            for k in all_target_keys
            if k in drafts_map
        ]
        if stage_mode in ("all", "render_v1"):
            v1_probes = run_batch_render(
                items=v1_items,
                version="v1",
                timeout_s=render_timeout_s,
                max_workers=args.render_workers,
            )
        else:
            v1_probes = {}
            for k in all_target_keys:
                if k in drafts_map:
                    rep = load_valid_probe_report(
                        render_dir_for(drafts_map[k]["task_id"], drafts_map[k]["draft_id"], "v1")
                    )
                    if rep is not None:
                        v1_probes[k] = rep

        if stage_mode == "render_v1":
            return None

        client = SiliconFlowClient()

        # Stage 3
        if stage_mode in ("all", "teacher"):
            teacher_map = run_stage3_teacher_repair(
                tasks_by_id=tasks_by_id,
                drafts_map=drafts_map,
                v1_probes=v1_probes,
                target_keys=all_target_keys,
                cfg=cfg,
                resolved=resolved,
                client=client,
                api_workers=args.api_workers,
            )
        else:
            teacher_map = load_teacher_map()

        if stage_mode == "teacher":
            return None

        # Stage 4
        v2_items = [
            (teacher_map[k]["task_id"], teacher_map[k]["draft_id"], teacher_map[k]["v2_code"])
            for k in all_target_keys
            if k in teacher_map
        ]
        if stage_mode in ("all", "render_v2"):
            v2_probes = run_batch_render(
                items=v2_items,
                version="v2",
                timeout_s=render_timeout_s,
                max_workers=args.render_workers,
            )
        else:
            v2_probes = {}
            for k in all_target_keys:
                if k in teacher_map:
                    rep = load_valid_probe_report(
                        render_dir_for(teacher_map[k]["task_id"], teacher_map[k]["draft_id"], "v2")
                    )
                    if rep is not None:
                        v2_probes[k] = rep

        if stage_mode == "render_v2":
            return None

        # Stage 5
        return run_stage5_dual_gate_and_export(
            tasks_by_id=tasks_by_id,
            drafts_map=drafts_map,
            v1_probes=v1_probes,
            teacher_map=teacher_map,
            v2_probes=v2_probes,
            target_keys=all_target_keys,
            cfg=cfg,
            resolved=resolved,
            client=client,
            api_workers=args.api_workers,
            max_sft_tokens=args.max_sft_tokens,
            max_v2_tokens=args.max_v2_tokens,
        )

    out = _run_pipeline_for_keys(tasks, draft_ids, target_keys, args.stage)
    if out is None:
        print(f"=== Stage '{args.stage}' completed successfully ===", flush=True)
        return 0

    sft_train, sft_val, funnel = out

    # Automatic K=3 supplementation if full run produced < 100 train trajectories within budget
    if args.stage == "all" and args.max_tasks is None and len(sft_train) < min_train_samples:
        cum_cost = float((funnel.get("api_ledger_summary") or {}).get("cumulative_cost_rmb", 0.0))
        if cum_cost < 20.5:
            kept_per_task = Counter(r["meta"]["task_id"] for r in sft_train)
            train_tasks_only = [t for t in tasks if t["split"] == "train"]
            # Prioritize tasks with fewer kept trajectories (0 first, then 1)
            supp_candidates = sorted(train_tasks_only, key=lambda t: (kept_per_task.get(t["task_id"], 0), t["task_id"]))
            # Estimate how many extra drafts needed assuming ~60% retention
            deficit = min_train_samples - len(sft_train)
            n_supp = min(len(supp_candidates), max(25, int(math.ceil(deficit / 0.55))))
            supp_tasks = supp_candidates[:n_supp]
            print(
                f"\n[FALLBACK K=3 SUPPLEMENTATION] sft_train={len(sft_train)} < {min_train_samples} "
                f"(cost=¥{cum_cost:.3f} < ¥20.50). Generating draft_id=2 for {len(supp_tasks)} train tasks ...",
                flush=True,
            )
            supp_keys = [draft_key(t["task_id"], 2) for t in supp_tasks]
            all_keys = target_keys + supp_keys
            out2 = _run_pipeline_for_keys(supp_tasks, [2], all_keys, "all")
            if out2 is not None:
                sft_train, sft_val, funnel = out2
        else:
            print(
                f"[WARN] sft_train={len(sft_train)} < {min_train_samples}, but cumulative API cost "
                f"¥{cum_cost:.3f} is too close to ¥25.00 budget fuse for K=3 supplementation.",
                flush=True,
            )

    print("\n================ PHASE 3 DATA FUNNEL REPORT ================", flush=True)
    print(json.dumps(funnel, indent=2, ensure_ascii=False), flush=True)
    print("============================================================", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
