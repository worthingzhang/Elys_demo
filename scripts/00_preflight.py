#!/usr/bin/env python3
"""Phase 0: Environment, Hardware VRAM Tier, WebGL Smoke & SiliconFlow API Preflight.

Outputs:
- configs/resolved_models.json  (Resolved hardware tier, student/teacher/judge models)
- outputs/logs/preflight_summary.json (Detailed diagnostic log)

Security & Safety Guarantees:
- NEVER hardcodes, prints, logs, or writes any API key.
- NEVER kills or interferes with other users' GPU processes.
- On HTTP 401 from SiliconFlow -> ZERO retries, immediate fail-fast.
- Uses host /usr/bin/google-chrome with SwiftShader flags for real headless WebGL smoke test.
"""

from __future__ import annotations

import importlib
import importlib.metadata
import io
import json
import os
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import yaml
from PIL import Image, ImageDraw

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.api_client import (  # noqa: E402
    MISSING_KEY_DIAGNOSTIC,
    SiliconFlowAPIError,
    SiliconFlowAuthError,
    SiliconFlowClient,
    build_multimodal_user_content,
    encode_png_bytes_to_data_url,
    infer_model_family,
)
from src.local_vlm import configure_safe_cache_env  # noqa: E402


DEFAULT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
DEFAULT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"
DEFAULT_SUMMARY_PATH = PROJECT_ROOT / "outputs" / "logs" / "preflight_summary.json"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load_config(path: Path = DEFAULT_CONFIG_PATH) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def inspect_gpus(config: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
    """Query nvidia-smi without disturbing any processes; lock single-GPU VRAM tier."""
    blockers: List[str] = []
    gpus: List[Dict[str, Any]] = []

    try:
        proc = subprocess.run(
            [
                "nvidia-smi",
                "--query-gpu=index,name,memory.total,memory.used,memory.free",
                "--format=csv,noheader,nounits",
            ],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if proc.returncode != 0:
            blockers.append(f"nvidia-smi returned exit code {proc.returncode}: {proc.stderr.strip()}")
        else:
            for line in proc.stdout.strip().splitlines():
                parts = [p.strip() for p in line.split(",")]
                if len(parts) < 5:
                    continue
                gpus.append(
                    {
                        "index": int(parts[0]),
                        "name": parts[1],
                        "memory_total_mib": int(float(parts[2])),
                        "memory_used_mib": int(float(parts[3])),
                        "memory_free_mib": int(float(parts[4])),
                    }
                )
    except FileNotFoundError:
        blockers.append("nvidia-smi not found on PATH; no NVIDIA GPU available.")
    except Exception as exc:
        blockers.append(f"Failed to inspect GPUs via nvidia-smi: {exc}")

    if not gpus:
        hw = {
            "gpus_detected": [],
            "selected_gpu_index": None,
            "selected_gpu_total_gib": 0.0,
            "selected_gpu_free_gib": 0.0,
            "tier": "insufficient_vram",
            "student_model": None,
            "quant_bits": None,
        }
        if not blockers:
            blockers.append("No NVIDIA GPUs detected by nvidia-smi.")
        return hw, blockers

    best = max(gpus, key=lambda g: g["memory_free_mib"])
    total_gib = round(best["memory_total_mib"] / 1024.0, 2)
    free_gib = round(best["memory_free_mib"] / 1024.0, 2)

    tiers_cfg = (config.get("hardware") or {}).get("vram_tiers") or {}
    high_min = float((tiers_cfg.get("high_38gb_plus") or {}).get("min_free_gib", 38.0))
    mid_min = float((tiers_cfg.get("mid_20_37gb") or {}).get("min_free_gib", 20.0))
    low_min = float((tiers_cfg.get("low_12_19gb") or {}).get("min_free_gib", 12.0))
    low_bf16_min = float((tiers_cfg.get("low_12_19gb") or {}).get("bf16_min_free_gib", 16.0))

    if free_gib >= high_min:
        tier = "high_38gb_plus"
        student_model = (tiers_cfg.get("high_38gb_plus") or {}).get(
            "student_model", "Qwen/Qwen3-VL-8B-Instruct"
        )
        quant_bits: Optional[int] = int((tiers_cfg.get("high_38gb_plus") or {}).get("quant_bits", 16))
        selected_idx: Optional[int] = best["index"]
    elif free_gib >= mid_min:
        tier = "mid_20_37gb"
        student_model = (tiers_cfg.get("mid_20_37gb") or {}).get(
            "student_model", "Qwen/Qwen3-VL-8B-Instruct"
        )
        quant_bits = int((tiers_cfg.get("mid_20_37gb") or {}).get("quant_bits", 4))
        selected_idx = best["index"]
    elif free_gib >= low_min:
        tier = "low_12_19gb"
        student_model = (tiers_cfg.get("low_12_19gb") or {}).get(
            "student_model", "Qwen/Qwen3-VL-4B-Instruct"
        )
        quant_bits = 16 if free_gib >= low_bf16_min else 4
        selected_idx = best["index"]
    else:
        tier = "insufficient_vram"
        student_model = None
        quant_bits = None
        selected_idx = None
        blockers.append(
            f"Insufficient free GPU VRAM: max single-GPU free VRAM is {free_gib:.2f} GiB "
            f"(GPU {best['index']}: {best['name']}, {best['memory_free_mib']} MiB free / "
            f"{best['memory_total_mib']} MiB total), below minimum 12.00 GiB required for local Qwen3-VL."
        )

    hw = {
        "gpus_detected": gpus,
        "selected_gpu_index": selected_idx,
        "selected_gpu_total_gib": total_gib,
        "selected_gpu_free_gib": free_gib,
        "tier": tier,
        "student_model": student_model,
        "quant_bits": quant_bits,
    }
    return hw, blockers


def inspect_disk_space() -> Dict[str, float]:
    data_usage = shutil.disk_usage("/data")
    root_usage = shutil.disk_usage("/")
    return {
        "disk_data_avail_gib": round(data_usage.free / (1024 ** 3), 2),
        "disk_root_avail_gib": round(root_usage.free / (1024 ** 3), 2),
        "disk_data_total_gib": round(data_usage.total / (1024 ** 3), 2),
        "disk_root_total_gib": round(root_usage.total / (1024 ** 3), 2),
    }


def inspect_packages() -> Tuple[Dict[str, str], Dict[str, Any], List[str]]:
    """Verify required Python packages and record exact versions or import issues."""
    # (display_key, import_name, dist_name, critical_for_gate0)
    specs = [
        ("torch", "torch", "torch", True),
        ("transformers", "transformers", "transformers", True),
        ("peft", "peft", "peft", False),
        ("accelerate", "accelerate", "accelerate", False),
        ("bitsandbytes", "bitsandbytes", "bitsandbytes", False),
        ("qwen_vl_utils", "qwen_vl_utils", "qwen-vl-utils", False),
        ("ms_swift", "swift", "ms-swift", False),
        ("playwright", "playwright", "playwright", True),
        ("openai", "openai", "openai", True),
        ("pillow", "PIL", "pillow", True),
        ("numpy", "numpy", "numpy", True),
        ("scipy", "scipy", "scipy", True),
        ("pyyaml", "yaml", "PyYAML", True),
        ("tqdm", "tqdm", "tqdm", True),
    ]
    versions: Dict[str, str] = {}
    details: Dict[str, Any] = {}
    blockers: List[str] = []

    for key, mod_name, dist_name, is_critical in specs:
        dist_ver: Optional[str] = None
        for candidate in (dist_name, dist_name.lower(), key):
            try:
                dist_ver = importlib.metadata.version(candidate)
                break
            except importlib.metadata.PackageNotFoundError:
                continue

        try:
            mod = importlib.import_module(mod_name)
            mod_ver = getattr(mod, "__version__", None) or dist_ver or "installed"
            versions[key] = str(mod_ver)
            details[key] = {
                "import_ok": True,
                "version": str(mod_ver),
                "dist_version": dist_ver,
                "file": getattr(mod, "__file__", None),
            }
        except Exception as exc:
            err_tag = f"IMPORT_ERROR: {type(exc).__name__}: {exc}"
            versions[key] = err_tag if dist_ver is None else f"{dist_ver} ({err_tag})"
            details[key] = {
                "import_ok": False,
                "version": dist_ver,
                "error": f"{type(exc).__name__}: {exc}",
            }
            if is_critical:
                blockers.append(f"Critical Python package '{key}' failed import: {type(exc).__name__}: {exc}")

    # Specific check: Qwen3VLForConditionalGeneration importability in transformers
    try:
        from transformers import AutoProcessor, Qwen3VLForConditionalGeneration  # noqa: F401

        details["qwen3_vl_class_ok"] = True
    except Exception as exc:
        details["qwen3_vl_class_ok"] = False
        details["qwen3_vl_class_error"] = f"{type(exc).__name__}: {exc}"
        blockers.append(f"Qwen3VLForConditionalGeneration import failed: {type(exc).__name__}: {exc}")

    # Check swift CLI availability
    swift_bin = Path(sys.executable).parent / "swift"
    details["swift_cli_path"] = str(swift_bin) if swift_bin.exists() else shutil.which("swift")

    return versions, details, blockers


def run_webgl_smoke_test(config: Dict[str, Any]) -> Tuple[bool, Dict[str, Any], List[str]]:
    """Run a real headless WebGL smoke test using Playwright + host Google Chrome + SwiftShader."""
    sandbox_cfg = config.get("sandbox") or {}
    browser_exec = str(sandbox_cfg.get("browser_executable", "/usr/bin/google-chrome"))
    chromium_args = list(
        sandbox_cfg.get(
            "chromium_args",
            [
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
                "--disable-dev-shm-usage",
            ],
        )
    )
    info: Dict[str, Any] = {
        "browser_executable": browser_exec,
        "browser_exists": Path(browser_exec).exists(),
        "chromium_args": chromium_args,
        "webgl_smoke_ok": False,
    }
    blockers: List[str] = []

    if not Path(browser_exec).exists():
        blockers.append(f"Browser executable not found at {browser_exec}")
        return False, info, blockers

    html = """<!doctype html>
<html>
<head><meta charset="utf-8"><title>WebGL Smoke</title></head>
<body style="margin:0;background:#000;">
<canvas id="c" width="256" height="256"></canvas>
<script>
window.__runWebGLSmoke = () => {
  const canvas = document.getElementById('c');
  let contextType = 'webgl2';
  let gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: true });
  if (!gl) {
    contextType = 'webgl';
    gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true });
  }
  if (!gl) {
    return { ok: false, error: 'Failed to create WebGL2/WebGL context' };
  }
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = gl.getParameter(gl.RENDERER);
  const vendor = gl.getParameter(gl.VENDOR);
  const version = gl.getParameter(gl.VERSION);
  const unmaskedRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : null;
  const unmaskedVendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : null;

  // Compile minimal shader and render a bright orange triangle over teal background
  const vsSrc = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
  const fsSrc = `precision mediump float; void main() { gl_FragColor = vec4(0.95, 0.45, 0.12, 1.0); }`;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'shader compile error');
    }
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    return { ok: false, error: gl.getProgramInfoLog(prog) || 'program link error' };
  }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.7, -0.7, 0.7, -0.7, 0.0, 0.75]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  gl.viewport(0, 0, 256, 256);
  gl.clearColor(0.08, 0.32, 0.55, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.finish();

  const centerPx = new Uint8Array(4);
  gl.readPixels(128, 128, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, centerPx);
  const cornerPx = new Uint8Array(4);
  gl.readPixels(8, 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, cornerPx);

  const nonBlackOk = (centerPx[0] > 180 && centerPx[1] > 80 && cornerPx[2] > 100);
  return {
    ok: nonBlackOk,
    context_type: contextType,
    renderer,
    vendor,
    version,
    unmasked_renderer: unmaskedRenderer,
    unmasked_vendor: unmaskedVendor,
    center_rgba: Array.from(centerPx),
    corner_rgba: Array.from(cornerPx),
    non_black_ok: nonBlackOk,
  };
};
</script>
</body>
</html>
"""

    t0 = time.monotonic()
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                executable_path=browser_exec,
                args=chromium_args,
            )
            try:
                page = browser.new_page(viewport={"width": 256, "height": 256})
                page.set_content(html, wait_until="load")
                res = page.evaluate("() => window.__runWebGLSmoke()")
                shot_bytes = page.screenshot(type="png")
                im = Image.open(io.BytesIO(shot_bytes)).convert("RGB")
                # Check screenshot also shows the orange triangle center pixel
                r, g, b = im.getpixel((128, 128))
                screenshot_non_black = (r > 180 and g > 80)

                info.update(res)
                info["screenshot_center_rgb"] = [r, g, b]
                info["screenshot_non_black_ok"] = screenshot_non_black
                info["latency_s"] = round(time.monotonic() - t0, 3)

                ok = bool(res.get("ok")) and screenshot_non_black
                info["webgl_smoke_ok"] = ok
                if not ok:
                    blockers.append(
                        f"Headless WebGL smoke test failed: res={res}, screenshot_non_black={screenshot_non_black}"
                    )
                return ok, info, blockers
            finally:
                browser.close()
    except Exception as exc:
        info["error"] = f"{type(exc).__name__}: {exc}"
        info["latency_s"] = round(time.monotonic() - t0, 3)
        blockers.append(f"Headless WebGL smoke test crashed: {type(exc).__name__}: {exc}")
        return False, info, blockers


def generate_vision_probe_png_bytes() -> bytes:
    """Create a 64x64 pure blue background PNG with a crisp bold white digit '7'."""
    img = Image.new("RGB", (64, 64), color=(15, 75, 220))
    draw = ImageDraw.Draw(img)
    # Crisp geometric '7' independent of system fonts
    draw.line([(16, 14), (48, 14)], fill=(255, 255, 255), width=7)
    draw.line([(46, 14), (26, 52)], fill=(255, 255, 255), width=7)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _check_blue_seven_answer(text: str) -> Tuple[bool, bool]:
    low = (text or "").lower()
    has_blue = ("blue" in low) or ("蓝" in low)
    has_seven = ("7" in low) or ("seven" in low) or ("七" in low)
    return has_blue, has_seven


def probe_single_vision_model(
    client: SiliconFlowClient,
    model_id: str,
    image_data_url: str,
    available_models_set: Optional[set],
) -> Dict[str, Any]:
    """Probe a single candidate vision model with 64x64 blue '7' PNG.

    Tests extra_body={"enable_thinking": False} first, then falls back without it if rejected.
    Propagates SiliconFlowAuthError immediately (0 retries on 401).
    """
    prompt = (
        "Look at this 64x64 image. State: (1) the background color, and (2) the white digit displayed. "
        "Answer in one short sentence."
    )
    messages = [
        {
            "role": "user",
            "content": build_multimodal_user_content(prompt, image_data_urls=[image_data_url]),
        }
    ]
    listed = (model_id in available_models_set) if available_models_set else None
    result: Dict[str, Any] = {
        "model": model_id,
        "family": infer_model_family(model_id),
        "listed_in_v1_models": listed,
        "vision_ok": False,
        "supports_enable_thinking": False,
        "content_snippet": None,
        "error": None,
    }

    # Attempt 1: with extra_body={"enable_thinking": False}
    try:
        resp = client.chat_completion(
            model=model_id,
            messages=messages,
            phase="preflight",
            call_key=f"probe_vision_nt_{model_id}",
            temperature=0.0,
            max_tokens=96,
            enable_thinking=False,
            force_enable_thinking_param=True,
        )
        content = (resp.get("content") or "").strip()
        has_blue, has_seven = _check_blue_seven_answer(content)
        result["supports_enable_thinking"] = True
        result["content_snippet"] = content[:160]
        result["latency_s"] = resp.get("latency_s")
        result["prompt_tokens"] = resp.get("prompt_tokens")
        result["completion_tokens"] = resp.get("completion_tokens")
        result["has_blue"] = has_blue
        result["has_seven"] = has_seven
        result["vision_ok"] = bool(content) and has_blue and has_seven
        if not result["vision_ok"]:
            result["error"] = f"Unexpected or empty vision response: {content!r}"
        return result
    except SiliconFlowAuthError:
        raise
    except SiliconFlowAPIError as exc:
        err_str = str(exc)
        # If HTTP 400/422 due to unsupported enable_thinking, retry once without enable_thinking
        if exc.http_status in (400, 422):
            result["enable_thinking_error"] = err_str[:240]
        else:
            result["error"] = err_str[:300]
            return result

    # Attempt 2: without enable_thinking parameter
    try:
        resp = client.chat_completion(
            model=model_id,
            messages=messages,
            phase="preflight",
            call_key=f"probe_vision_plain_{model_id}",
            temperature=0.0,
            max_tokens=96,
            enable_thinking=None,
            force_enable_thinking_param=False,
        )
        content = (resp.get("content") or "").strip()
        has_blue, has_seven = _check_blue_seven_answer(content)
        result["supports_enable_thinking"] = False
        result["content_snippet"] = content[:160]
        result["latency_s"] = resp.get("latency_s")
        result["prompt_tokens"] = resp.get("prompt_tokens")
        result["completion_tokens"] = resp.get("completion_tokens")
        result["has_blue"] = has_blue
        result["has_seven"] = has_seven
        result["vision_ok"] = bool(content) and has_blue and has_seven
        if not result["vision_ok"]:
            result["error"] = f"Unexpected or empty vision response (plain): {content!r}"
        return result
    except SiliconFlowAuthError:
        raise
    except Exception as exc:
        result["error"] = f"{type(exc).__name__}: {str(exc)[:300]}"
        return result


def inspect_siliconflow_api(config: Dict[str, Any]) -> Tuple[Dict[str, Any], List[str]]:
    """Verify env key, GET /v1/models (0 retries on 401), and probe vision models."""
    api_cfg = config.get("api") or {}
    base_url = str(api_cfg.get("base_url", "https://api.siliconflow.cn/v1"))
    key_env_var = str(api_cfg.get("key_env_var", "SILICONFLOW_API_KEY"))
    key_present = bool(os.environ.get(key_env_var, "").strip())

    api_section: Dict[str, Any] = {
        "base_url": base_url,
        "key_env_var": key_env_var,
        "key_present": key_present,
        "auth_ok": False,
        "teacher_model": None,
        "teacher_family": None,
        "main_judge_model": None,
        "main_judge_family": None,
        "cross_family_verified": False,
        "audit_judge_model": None,
        "audit_judge_family": None,
        "supports_enable_thinking": {},
        "probe_results": {},
    }
    blockers: List[str] = []

    if not key_present:
        blockers.append(MISSING_KEY_DIAGNOSTIC)
        return api_section, blockers

    try:
        client = SiliconFlowClient(config_path=DEFAULT_CONFIG_PATH)
        available_models = client.list_models(phase="preflight", call_key="preflight_list_models")
        api_section["auth_ok"] = True
        available_set = set(available_models)
        api_section["probe_results"]["_v1_models_count"] = len(available_models)
    except SiliconFlowAuthError as exc:
        api_section["auth_ok"] = False
        api_section["probe_results"]["_auth_error"] = str(exc)
        blockers.append(str(exc))
        return api_section, blockers
    except Exception as exc:
        api_section["auth_ok"] = False
        err_msg = f"SiliconFlow GET /v1/models failed: {type(exc).__name__}: {exc}"
        api_section["probe_results"]["_models_list_error"] = err_msg
        blockers.append(err_msg)
        return api_section, blockers

    probe_data_url = encode_png_bytes_to_data_url(generate_vision_probe_png_bytes())

    def _probe_cached(model_id: str) -> Dict[str, Any]:
        if model_id in api_section["probe_results"]:
            return api_section["probe_results"][model_id]
        res = probe_single_vision_model(client, model_id, probe_data_url, available_set)
        api_section["probe_results"][model_id] = res
        if res.get("vision_ok"):
            api_section["supports_enable_thinking"][model_id] = bool(res.get("supports_enable_thinking", False))
        return res

    # 1. Resolve Teacher model
    teacher_candidates: List[str] = list(
        api_cfg.get(
            "teacher_candidates",
            [
                "deepseek-ai/DeepSeek-V4.1-Flash",
                "Qwen/Qwen3.8-27B",
                "Qwen/Qwen3-VL-32B-Instruct",
                "Qwen/Qwen3.5-35B-A3B",
            ],
        )
    )
    try:
        for cand in teacher_candidates:
            res = _probe_cached(cand)
            if res.get("vision_ok"):
                api_section["teacher_model"] = cand
                api_section["teacher_family"] = infer_model_family(cand)
                break

        if not api_section["teacher_model"]:
            blockers.append(
                f"No teacher candidate passed 64x64 vision probe: tried {teacher_candidates}"
            )
            return api_section, blockers

        # 2. Resolve Main Judge model (STRICTLY cross-family from Teacher!)
        teacher_family = str(api_section["teacher_family"])
        judge_map = api_cfg.get("main_judge_candidates_by_teacher_family") or {}
        judge_candidates: List[str] = list(judge_map.get(teacher_family, []))
        for cand in judge_candidates:
            if infer_model_family(cand) == teacher_family:
                continue
            res = _probe_cached(cand)
            if res.get("vision_ok"):
                api_section["main_judge_model"] = cand
                api_section["main_judge_family"] = infer_model_family(cand)
                break

        if not api_section["main_judge_model"]:
            blockers.append(
                f"No cross-family main judge candidate passed vision probe for teacher_family='{teacher_family}': "
                f"tried {judge_candidates}"
            )
        else:
            api_section["cross_family_verified"] = (
                api_section["teacher_family"] != api_section["main_judge_family"]
            )
            if not api_section["cross_family_verified"]:
                blockers.append("Cross-family separation check failed between teacher and main judge.")

        # 3. Probe Third-Family Audit Judge (non-blocking if unavailable)
        audit_candidates: List[str] = list(api_cfg.get("audit_judge_candidates", ["zai-org/GLM-5.3-Flash"]))
        for cand in audit_candidates:
            res = _probe_cached(cand)
            if res.get("vision_ok"):
                api_section["audit_judge_model"] = cand
                api_section["audit_judge_family"] = infer_model_family(cand)
                break

    except SiliconFlowAuthError as exc:
        api_section["auth_ok"] = False
        blockers.append(str(exc))

    return api_section, blockers


def write_json_atomic(path: Path, payload: Dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(path.suffix + ".tmp")
    tmp_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp_path.replace(path)


def main() -> int:
    config = load_config(DEFAULT_CONFIG_PATH)
    cache_env = configure_safe_cache_env(config)

    hw, hw_blockers = inspect_gpus(config)
    disk = inspect_disk_space()
    pkg_versions, pkg_details, pkg_blockers = inspect_packages()
    webgl_ok, webgl_details, webgl_blockers = run_webgl_smoke_test(config)
    api_section, api_blockers = inspect_siliconflow_api(config)

    blocking_reasons: List[str] = []
    blocking_reasons.extend(hw_blockers)
    blocking_reasons.extend(pkg_blockers)
    blocking_reasons.extend(webgl_blockers)
    blocking_reasons.extend(api_blockers)

    preflight_passed = len(blocking_reasons) == 0
    ts = _utc_now_iso()

    resolved_models: Dict[str, Any] = {
        "timestamp_utc": ts,
        "preflight_passed": preflight_passed,
        "blocking_reasons": blocking_reasons,
        "hardware": hw,
        "api": api_section,
        "runtime": {
            "python_executable": sys.executable,
            "browser_executable": webgl_details.get("browser_executable", "/usr/bin/google-chrome"),
            "webgl_smoke_ok": webgl_ok,
            "disk_data_avail_gib": disk["disk_data_avail_gib"],
            "disk_root_avail_gib": disk["disk_root_avail_gib"],
            "packages": pkg_versions,
        },
    }

    preflight_summary: Dict[str, Any] = {
        "timestamp_utc": ts,
        "preflight_passed": preflight_passed,
        "blocking_reasons": blocking_reasons,
        "cache_env_applied": cache_env,
        "hardware": hw,
        "disk": disk,
        "webgl_smoke": webgl_details,
        "packages_detail": pkg_details,
        "api": api_section,
    }

    write_json_atomic(DEFAULT_RESOLVED_PATH, resolved_models)
    write_json_atomic(DEFAULT_SUMMARY_PATH, preflight_summary)

    print("=" * 72)
    print(f"PHASE 0 PREFLIGHT SUMMARY ({ts})")
    print("=" * 72)
    print(
        f"Hardware : tier={hw['tier']}, selected_gpu={hw['selected_gpu_index']}, "
        f"max_free={hw['selected_gpu_free_gib']:.2f} GiB / {hw['selected_gpu_total_gib']:.2f} GiB, "
        f"student={hw['student_model']} (quant_bits={hw['quant_bits']})"
    )
    print(
        f"Disk     : /data avail={disk['disk_data_avail_gib']:.2f} GiB, "
        f"/ avail={disk['disk_root_avail_gib']:.2f} GiB"
    )
    print(
        f"WebGL    : ok={webgl_ok}, context={webgl_details.get('context_type')}, "
        f"renderer={webgl_details.get('unmasked_renderer') or webgl_details.get('renderer')}"
    )
    print(
        f"API      : key_present={api_section['key_present']}, auth_ok={api_section['auth_ok']}, "
        f"teacher={api_section['teacher_model']}, main_judge={api_section['main_judge_model']}, "
        f"cross_family={api_section['cross_family_verified']}, audit_judge={api_section['audit_judge_model']}"
    )
    print(f"Gate 0   : preflight_passed={preflight_passed}")
    if blocking_reasons:
        print("Blocking reasons:")
        for idx, reason in enumerate(blocking_reasons, 1):
            print(f"  [{idx}] {reason}")
    print(f"Written  : {DEFAULT_RESOLVED_PATH}")
    print(f"Written  : {DEFAULT_SUMMARY_PATH}")
    print("=" * 72)

    return 0 if preflight_passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
