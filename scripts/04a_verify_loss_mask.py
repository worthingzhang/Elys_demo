#!/usr/bin/env python3
"""Phase 4a: Mandatory Pre-Train Loss Mask Verification & Sequence Length Audit.

Verifies on CPU (ZERO GPU usage) that ms-swift's Qwen3-VL template with
`loss_scale='last_round'`, `IMAGE_MAX_TOKEN_NUM=1024`, `max_length=7680` (default,
configurable via `--max-length`), and `truncation_strategy='delete'` strictly:

  --mode visual (Model A / G4):
    1. Defaults to `data/sft_train.jsonl` & `data/sft_val.jsonl`, outputs
       `outputs/logs/loss_mask_audit.txt` & `.json`.
    2. Masks 100% of System prompt, User 1 brief, Assistant 1 (defective student v1),
       User 2 prompt, and all 1024 `<|image_pad|>` vision tokens (`labels == -100`).
    3. Supervises 100% of Assistant 2 (`<visual_observation>`, `<edit_plan>`, and
       repaired `buildScene` JS code + EOS) with zero leakage and zero truncation.
    4. Runs negative control (`loss_scale='default'`) proving Turn 1 leakage is caught.
    5. Scans ALL train & val samples and checks `>max_length` count == 0.

  --mode novis (Model B / G_novis):
    1. Defaults to `data/sft_novis_train.jsonl` & `data/sft_novis_val.jsonl`, outputs
       `outputs/logs/loss_mask_audit_novis.txt` & `.json`.
    2. Asserts 0 `<|image_pad|>` / vision tokens across inspected & all scanned samples,
       and no `images` or `<image>` tags.
    3. Asserts 0 `<visual_observation>` tags in supervised decoded text & all scanned
       Assistant 2 targets.
    4. Asserts Turn 2 supervised text contains `<edit_plan>` and `buildScene` v2 code.
    5. Masks 100% of Turn 1 student draft & all prompts (`labels == -100`).
    6. Runs negative control (`loss_scale='default'`) proving Turn 1 leakage is caught.
    7. Scans ALL novis train & val samples and checks `>max_length` count == 0.

Supports `--synthetic-smoke` for Wave 2/3 zero-GPU self-verification (writes to
`/tmp/synthetic_mask_audit_{mode}.*` by default so `outputs/logs/loss_mask_audit*`
remains clean for real Gate 3 audits).
"""

from __future__ import annotations

import os

# Enforce ZERO GPU usage and fork-safe tokenization BEFORE importing torch/swift/transformers.
os.environ["CUDA_VISIBLE_DEVICES"] = ""
os.environ["TOKENIZERS_PARALLELISM"] = "false"
os.environ.setdefault("USE_SWIFT_V5", "0")

import argparse
import importlib.metadata as importlib_metadata
import json
import math
import re
import sys
import tempfile
import traceback
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import yaml

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.local_vlm import configure_safe_cache_env
from src.prompts import (
    SYSTEM_SFT_MULTITURN,
    build_sft_multiturn_record,
    format_code_block,
    format_probe_summary,
)


DEFAULT_CONFIG_PATH = PROJECT_ROOT / "configs" / "experiment_config.yaml"
DEFAULT_RESOLVED_PATH = PROJECT_ROOT / "configs" / "resolved_models.json"
DEFAULT_MAX_LENGTH = 7680

MODE_DEFAULTS: Dict[str, Dict[str, Path]] = {
    "visual": {
        "train_file": PROJECT_ROOT / "data" / "sft_train.jsonl",
        "val_file": PROJECT_ROOT / "data" / "sft_val.jsonl",
        "out_txt": PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit.txt",
        "out_json": PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit.json",
        "smoke_txt": Path("/tmp/synthetic_mask_audit_visual.txt"),
        "smoke_json": Path("/tmp/synthetic_mask_audit_visual.json"),
    },
    "novis": {
        "train_file": PROJECT_ROOT / "data" / "sft_novis_train.jsonl",
        "val_file": PROJECT_ROOT / "data" / "sft_novis_val.jsonl",
        "out_txt": PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit_novis.txt",
        "out_json": PROJECT_ROOT / "outputs" / "logs" / "loss_mask_audit_novis.json",
        "smoke_txt": Path("/tmp/synthetic_mask_audit_novis.txt"),
        "smoke_json": Path("/tmp/synthetic_mask_audit_novis.json"),
    },
}

SMOKE_IMAGE_PATH = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal" / "diag_4view.png"
SMOKE_PROBE_PATH = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal" / "probe_report.json"
SMOKE_SCENE_JS_PATH = PROJECT_ROOT / "outputs" / "smoke_tests" / "normal" / "scene.js"

_VISUAL_OBS_RE = re.compile(r"</?visual_observation\b[^>]*>", re.IGNORECASE)


def _load_yaml(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as f:
        return yaml.safe_load(f) or {}


def _load_json(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    with path.open("r", encoding="utf-8") as f:
        return json.load(f) or {}


def _read_jsonl(path: Path) -> List[Dict[str, Any]]:
    records: List[Dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as f:
        for line_no, raw in enumerate(f, start=1):
            s = raw.strip()
            if not s:
                continue
            try:
                records.append(json.loads(s))
            except json.JSONDecodeError as exc:
                raise ValueError(f"Invalid JSON at {path}:{line_no}: {exc}") from exc
    return records


def _pkg_version(name: str) -> str:
    try:
        return importlib_metadata.version(name)
    except Exception:
        return "not_installed"


def _extract_unique_lines(source_text: str, excluded_text: str, min_len: int = 18, limit: int = 12) -> List[str]:
    """Return non-trivial lines from `source_text` that do not appear in `excluded_text`."""
    candidates: List[str] = []
    seen = set()
    for raw_line in (source_text or "").splitlines():
        line = raw_line.strip()
        if len(line) < min_len:
            continue
        if line in seen:
            continue
        if line in (excluded_text or ""):
            continue
        seen.add(line)
        candidates.append(line)
        if len(candidates) >= limit:
            break
    return candidates


def _get_vision_special_token_ids(processor: Any, tokenizer: Any) -> Dict[str, int]:
    """Collect Qwen3-VL vision placeholder/delimiter token IDs."""
    ids: Dict[str, int] = {}
    img_id = getattr(processor, "image_token_id", None)
    if isinstance(img_id, int) and img_id >= 0:
        ids["image_token_id"] = img_id
    for tok in ("<|image_pad|>", "<|vision_start|>", "<|vision_end|>", "<|video_pad|>"):
        tid = tokenizer.convert_tokens_to_ids(tok)
        if isinstance(tid, int) and tid >= 0 and tid != getattr(tokenizer, "unk_token_id", -1):
            ids[tok] = tid
    return ids


def _build_synthetic_novis_record(
    brief: str,
    v1_code: str,
    probe_report: Dict[str, Any],
    v2_plan: str,
    v2_code: str,
    meta: Dict[str, Any],
) -> Dict[str, Any]:
    """Build a pure-text (no image, no <visual_observation>) Schema 4.2 novis SFT record."""
    sys_novis = (
        "Three.js 3D debugging engineer. Turn 1: write `export function buildScene(THREE,scene,camera,renderer,controls,ui)` "
        "(procedural Three.js only; bases grounded at y=0; >=2 responsive UI controls). "
        "Turn 2: inspect StateProbe telemetry (no render image) to fix all runtime/spatial/grounding/clipping/framing/lighting/UI flaws "
        "and emit strictly 2 parts: `<edit_plan>` (3-5 terse 1-line edits) and one repaired ```javascript``` `buildScene` block."
    )
    probe_text = format_probe_summary(probe_report)
    turn2_user = (
        "StateProbe telemetry (no render image):\n"
        f"{probe_text}\n"
        "Diagnose all defects from your v1 code and StateProbe telemetry and emit `<edit_plan>` and repaired ```javascript``` `buildScene`."
    )
    asst2 = f"<edit_plan>\n{v2_plan}\n</edit_plan>\n{format_code_block(v2_code)}"
    return {
        "messages": [
            {"role": "system", "content": sys_novis},
            {"role": "user", "content": brief.strip()},
            {"role": "assistant", "content": format_code_block(v1_code)},
            {"role": "user", "content": turn2_user},
            {"role": "assistant", "content": asst2},
        ],
        "meta": meta,
    }


def _build_synthetic_smoke_datasets(tmp_dir: Path, mode: str) -> Tuple[Path, Path]:
    """Build 3 realistic train records + 1 val record for either `visual` or `novis` smoke test."""
    if mode == "visual" and not SMOKE_IMAGE_PATH.is_file():
        raise FileNotFoundError(f"Smoke test image not found: {SMOKE_IMAGE_PATH}")
    probe_report = _load_json(SMOKE_PROBE_PATH) if SMOKE_PROBE_PATH.is_file() else {
        "task_id": "smoke_normal",
        "exec_ok": True,
        "non_blank_ok": True,
        "has_nan": False,
        "timed_out": False,
        "mesh_count": 37,
        "triangle_count": 690,
        "probe_score": 92.94,
    }
    real_scene_js = (
        SMOKE_SCENE_JS_PATH.read_text(encoding="utf-8").strip()
        if SMOKE_SCENE_JS_PATH.is_file()
        else "export function buildScene(THREE, scene, camera, renderer, controls, ui) { scene.add(new THREE.Group()); }"
    )

    img_abs = str(SMOKE_IMAGE_PATH.resolve())

    samples_spec = [
        {
            "task_id": f"synthetic_{mode}_arch_001",
            "domain": "architecture",
            "brief": (
                "SYNTHETIC_BRIEF_TOKEN_ALPHA_001: Build a Nordic timber cottage with a stone foundation "
                "seated cleanly at y = 0, pitched red roof, four-sided windows, stone chimney, warm dusk "
                "lighting, and at least 2 interactive UI controls (Night Mode toggle and Roof Pitch slider)."
            ),
            "v1_code": (
                "export function buildScene(THREE, scene, camera, renderer, controls, ui) {\n"
                "  const UNIQUE_V1_DRAFT_SENTINEL_ALPHA_9001 = new THREE.BoxGeometry(4.0, 2.3, 3.2);\n"
                "  const floatingWallsDraft = new THREE.Mesh(UNIQUE_V1_DRAFT_SENTINEL_ALPHA_9001,\n"
                "    new THREE.MeshStandardMaterial({ color: 0xeadbc8 }));\n"
                "  floatingWallsDraft.position.set(0, 3.85, 0); // V1_BUG_FLOATING_WALLS\n"
                "  scene.add(floatingWallsDraft);\n"
                "  camera.position.set(14, 9, 14);\n"
                "  controls.target.set(0, 1.5, 0);\n"
                "}"
            ),
            "v2_obs": (
                "In [1] HERO 3/4 and [2] FRONT ELEVATION (+Z), the cottage walls are visibly floating above "
                "the ground plane without a stone foundation, matching the StateProbe grounding deficit. "
                "In [3] TOP-DOWN (1m Grid, X=Red Z=Blue), the footprint lacks corner beams, front steps, and "
                "surrounding terrain context, while [4] REAR/ALT ANGLE shows unmodeled back wall geometry and "
                "missing windows. Furthermore, StateProbe reports hero framing out_of_bounds=True and missing "
                "interactive controls."
            ),
            "v2_plan": (
                "1. Seat `nordic_cottage` foundation (4.4x0.35x3.6) at y=0.175 so Box3.min.y=0.0.\n"
                "2. Place walls at y=1.50 with corner timber beams, front porch step, hinged door, and 6 windows.\n"
                "3. Anchor `roof_assembly` at y=2.65 with pitched roof prism and stone chimney.\n"
                "4. Pull camera and controls.target to keep hero width/height coverage inside 0.35-0.85.\n"
                "5. Register responsive Night Mode toggle, Roof Pitch slider, and Door/Accent button via `ui`."
            ),
            "v2_code": real_scene_js,
        },
        {
            "task_id": f"synthetic_{mode}_machine_002",
            "domain": "machines",
            "brief": (
                "SYNTHETIC_BRIEF_TOKEN_BETA_002: Build a stylized Dutch windmill seated on an octagonal "
                "stone plinth at y = 0, four timber lattice sails on a forward hub, tailpole bracing, "
                "golden-hour sunlight, and interactive Sail Speed slider plus Lantern Glow toggle."
            ),
            "v1_code": (
                "export function buildScene(THREE, scene, camera, renderer, controls, ui) {\n"
                "  const UNIQUE_V1_DRAFT_SENTINEL_BETA_9002 = new THREE.CylinderGeometry(1.5, 2.2, 6, 8);\n"
                "  const sunkenTowerDraft = new THREE.Mesh(UNIQUE_V1_DRAFT_SENTINEL_BETA_9002,\n"
                "    new THREE.MeshStandardMaterial({ color: 0x998877 }));\n"
                "  sunkenTowerDraft.position.set(0, -1.8, 0); // V1_BUG_SUNKEN_TOWER\n"
                "  scene.add(sunkenTowerDraft);\n"
                "}"
            ),
            "v2_obs": (
                "In [2] FRONT ELEVATION (+Z), the octagonal mill tower sinks nearly 2m below y=0 because "
                "CylinderGeometry is centered at its midpoint. In [1] HERO 3/4 and [4] REAR/ALT ANGLE, "
                "there are no sails, cap roof, or rear tailpole brace, and [3] TOP-DOWN (1m Grid, X=Red Z=Blue) "
                "reveals an ungrounded footprint with zero UI controls registered."
            ),
            "v2_plan": (
                "1. Ground `windmill_tower` plinth (height 0.8) at y=0.4 and tapered body (height 5.2) at y=3.4.\n"
                "2. Add conical timber cap at y=6.55 and forward rotor hub at (0, 5.4, 1.55) with 4 lattice blades.\n"
                "3. Add rear wooden tailpole support anchored to ground at z=-3.2 for rear completeness.\n"
                "4. Wire Sail Speed slider and Lantern Glow toggle with immediate transform/emissive updates."
            ),
            "v2_code": (
                "export function buildScene(THREE, scene, camera, renderer, controls, ui) {\n"
                "  scene.background = new THREE.Color(0xd9e8f5);\n"
                "  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3f5432, 0.9));\n"
                "  const sun = new THREE.DirectionalLight(0xffddaa, 1.8);\n"
                "  sun.position.set(9, 13, 8); sun.castShadow = true; scene.add(sun);\n"
                "  const ground = new THREE.Mesh(new THREE.PlaneGeometry(36, 36),\n"
                "    new THREE.MeshStandardMaterial({ color: 0x5c7f43, roughness: 0.9 }));\n"
                "  ground.name = 'ground_meadow'; ground.rotation.x = -Math.PI / 2;\n"
                "  ground.userData.isGround = true; ground.receiveShadow = true; scene.add(ground);\n"
                "  const mill = new THREE.Group(); mill.name = 'windmill_tower';\n"
                "  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.5, 0.8, 8),\n"
                "    new THREE.MeshStandardMaterial({ color: 0x777b80, roughness: 0.9 }));\n"
                "  plinth.position.y = 0.4; mill.add(plinth);\n"
                "  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.1, 5.2, 8),\n"
                "    new THREE.MeshStandardMaterial({ color: 0xded3c0, roughness: 0.8 }));\n"
                "  body.position.y = 3.4; mill.add(body);\n"
                "  const hub = new THREE.Group(); hub.name = 'sail_rotor'; hub.position.set(0, 5.2, 1.65);\n"
                "  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.8 });\n"
                "  for (let i = 0; i < 4; i++) {\n"
                "    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.4, 0.1), bladeMat);\n"
                "    arm.rotation.z = (i * Math.PI) / 2;\n"
                "    arm.position.set(Math.sin(-arm.rotation.z) * 1.7, Math.cos(arm.rotation.z) * 1.7, 0);\n"
                "    hub.add(arm);\n"
                "  }\n"
                "  mill.add(hub);\n"
                "  const lanternMat = new THREE.MeshStandardMaterial({ color: 0xffd27d, emissive: 0xff9922, emissiveIntensity: 0.4 });\n"
                "  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), lanternMat);\n"
                "  lantern.position.set(0, 2.4, 2.15); mill.add(lantern); scene.add(mill);\n"
                "  let sailSpeed = 0.8;\n"
                "  ui.addSlider('Sail Speed', 0.0, 3.0, 0.8, 0.1, (v) => { sailSpeed = v; hub.rotation.z += 0.25; });\n"
                "  ui.addToggle('Lantern Glow', true, (on) => { lanternMat.emissiveIntensity = on ? 1.4 : 0.05; });\n"
                "  camera.position.set(9, 6.5, 11); controls.target.set(0, 3.2, 0); controls.update();\n"
                "  return { update(dt) { hub.rotation.z -= dt * sailSpeed; } };\n"
                "}"
            ),
        },
        {
            "task_id": f"synthetic_{mode}_scifi_003",
            "domain": "scifi_space",
            "brief": (
                "SYNTHETIC_BRIEF_TOKEN_GAMMA_003: Build a lunar relay beacon tower anchored on a cratered "
                "regolith pad at y = 0 with three support struts, glowing cyan energy core, orbital ring "
                "marked floating, starfield dusk sky, and Power Level slider plus Beacon Pulse toggle."
            ),
            "v1_code": (
                "export function buildScene(THREE, scene, camera, renderer, controls, ui) {\n"
                "  const UNIQUE_V1_DRAFT_SENTINEL_GAMMA_9003 = new THREE.OctahedronGeometry(0.9);\n"
                "  const brokenCoreDraft = new THREE.Mesh(UNIQUE_V1_DRAFT_SENTINEL_GAMMA_9003);\n"
                "  scene.add(brokenCoreDraft);\n"
                "  // V1_BUG_NO_LIGHTS_OR_STRUTS\n"
                "}"
            ),
            "v2_obs": (
                "In [1] HERO 3/4 and [2] FRONT ELEVATION (+Z), the draft displays only a bare unlit octahedron "
                "centered at the origin with half its body submerged and no regolith base or tripod struts. "
                "In [3] TOP-DOWN (1m Grid, X=Red Z=Blue), there is no radial strut symmetry or beacon pad, and "
                "[4] REAR/ALT ANGLE confirms missing structural ribs and dark contrast."
            ),
            "v2_plan": (
                "1. Create `lunar_pad` cylinder (r=3.6, h=0.3) seated at y=0.15 on dark regolith ground.\n"
                "2. Build `relay_tower` with 3 angled landing struts and central mast up to y=5.0.\n"
                "3. Add glowing `orbital_ring` with `userData.floating = true` around the cyan core at y=4.2.\n"
                "4. Add Power Level slider and Beacon Pulse toggle that immediately update core scale & intensity."
            ),
            "v2_code": (
                "export function buildScene(THREE, scene, camera, renderer, controls, ui) {\n"
                "  scene.background = new THREE.Color(0x0b1020);\n"
                "  scene.add(new THREE.HemisphereLight(0x6699cc, 0x1a1e2e, 0.7));\n"
                "  const key = new THREE.DirectionalLight(0xdbeeff, 1.7);\n"
                "  key.position.set(8, 12, 7); key.castShadow = true; scene.add(key);\n"
                "  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40),\n"
                "    new THREE.MeshStandardMaterial({ color: 0x3b404d, roughness: 0.95 }));\n"
                "  ground.name = 'regolith_floor'; ground.rotation.x = -Math.PI / 2;\n"
                "  ground.userData.isGround = true; ground.receiveShadow = true; scene.add(ground);\n"
                "  const tower = new THREE.Group(); tower.name = 'relay_tower';\n"
                "  const pad = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 0.3, 24),\n"
                "    new THREE.MeshStandardMaterial({ color: 0x5c6473, metalness: 0.3, roughness: 0.7 }));\n"
                "  pad.position.y = 0.15; tower.add(pad);\n"
                "  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 4.6, 12),\n"
                "    new THREE.MeshStandardMaterial({ color: 0x8d99ae, metalness: 0.6, roughness: 0.35 }));\n"
                "  mast.position.y = 2.6; tower.add(mast); scene.add(tower);\n"
                "  const ring = new THREE.Group(); ring.name = 'orbital_ring'; ring.userData.floating = true;\n"
                "  ring.position.y = 4.2;\n"
                "  const coreMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5 });\n"
                "  const torus = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 16, 48), coreMat);\n"
                "  torus.rotation.x = Math.PI / 2.6; ring.add(torus); scene.add(ring);\n"
                "  ui.addSlider('Power Level', 0.5, 2.5, 1.5, 0.1, (v) => { coreMat.emissiveIntensity = v; torus.scale.setScalar(0.8 + v * 0.2); });\n"
                "  ui.addToggle('Beacon Pulse', true, (on) => { ring.visible = on; });\n"
                "  camera.position.set(7.5, 5.2, 8.5); controls.target.set(0, 2.4, 0); controls.update();\n"
                "  return { update(dt) { ring.rotation.y += dt * 0.6; } };\n"
                "}"
            ),
        },
    ]

    records = []
    for i, sp in enumerate(samples_spec):
        meta = {
            "task_id": sp["task_id"],
            "draft_id": i,
            "domain": sp["domain"],
            "v1_exec_ok": True,
            "v1_probe_score": 42.0 + i * 5.0,
            "v2_probe_score": 92.94,
            "edit_distance": 0.65,
            "gate2_verdict": "v2_consistent_win",
        }
        if mode == "visual":
            v2_response = (
                f"<visual_observation>\n{sp['v2_obs']}\n</visual_observation>\n"
                f"<edit_plan>\n{sp['v2_plan']}\n</edit_plan>\n"
                f"```javascript\n{sp['v2_code']}\n```"
            )
            rec = build_sft_multiturn_record(
                brief=sp["brief"],
                v1_code=sp["v1_code"],
                probe_report=probe_report,
                assistant_v2_response=v2_response,
                image_path=img_abs,
                meta=meta,
            )
        else:
            rec = _build_synthetic_novis_record(
                brief=sp["brief"],
                v1_code=sp["v1_code"],
                probe_report=probe_report,
                v2_plan=sp["v2_plan"],
                v2_code=sp["v2_code"],
                meta=meta,
            )
        records.append(rec)

    train_path = tmp_dir / f"synthetic_sft_{mode}_train.jsonl"
    val_path = tmp_dir / f"synthetic_sft_{mode}_val.jsonl"
    train_path.write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in records) + "\n", encoding="utf-8")
    val_path.write_text(json.dumps(records[0], ensure_ascii=False) + "\n", encoding="utf-8")
    return train_path, val_path


def _inspect_single_sample(
    sample_idx: int,
    raw_rec: Dict[str, Any],
    swift_row: Dict[str, Any],
    template: Any,
    processor: Any,
    max_length: int,
    image_max_token_num: int,
    mode: str,
) -> Dict[str, Any]:
    """Run all strict loss-mask assertions on a single sample (`visual` or `novis`)."""
    tokenizer = template.tokenizer
    vision_ids = _get_vision_special_token_ids(processor, tokenizer)
    image_token_id = vision_ids.get("image_token_id", vision_ids.get("<|image_pad|>"))
    vision_id_set = set(vision_ids.values())

    messages = raw_rec.get("messages") or []
    images = raw_rec.get("images") or []
    meta = raw_rec.get("meta") or {}
    task_id = str(meta.get("task_id", f"sample_{sample_idx}"))

    sys_text = messages[0]["content"] if len(messages) > 0 else ""
    user1_text = messages[1]["content"] if len(messages) > 1 else ""
    asst1_text = messages[2]["content"] if len(messages) > 2 else ""
    user2_text = messages[3]["content"] if len(messages) > 3 else ""
    asst2_text = messages[4]["content"] if len(messages) > 4 else ""

    assertions: Dict[str, Dict[str, Any]] = {}
    failures: List[str] = []

    def _record(name: str, ok: bool, detail: str) -> None:
        assertions[name] = {"passed": bool(ok), "detail": detail}
        if not ok:
            failures.append(f"[sample {sample_idx} / {task_id}] {name}: {detail}")

    # Schema & modality check
    roles = [m.get("role") for m in messages]
    expected_roles = ["system", "user", "assistant", "user", "assistant"]
    if mode == "visual":
        has_img_tag = "<image>" in str(user2_text)
        _record(
            "schema_5turn_visual",
            roles == expected_roles and len(images) >= 1 and all(Path(p).is_file() for p in images) and has_img_tag,
            f"roles={roles}, num_images={len(images)}, images_exist={[Path(p).is_file() for p in images]}, has_image_tag={has_img_tag}",
        )
    else:
        any_img_tag = any("<image>" in str(m.get("content", "")) for m in messages)
        _record(
            "schema_5turn_novis",
            roles == expected_roles and len(images) == 0 and not any_img_tag,
            f"roles={roles}, num_images={len(images)}, any_image_tag={any_img_tag}",
        )

    # Encode with strict max_length and truncation_strategy='raise' (mirrors delete)
    exceeded_max_length = False
    encode_error: Optional[str] = None
    encoded: Optional[Dict[str, Any]] = None
    try:
        template.max_length = max_length
        template.truncation_strategy = "raise"
        encoded = template.encode(swift_row)
    except Exception as exc:
        if exc.__class__.__name__ == "MaxLengthError" or "max_length" in str(exc).lower():
            exceeded_max_length = True
            encode_error = f"{exc.__class__.__name__}: {exc}"
            template.max_length = None
            encoded = template.encode(swift_row)
        else:
            encode_error = f"{exc.__class__.__name__}: {exc}"
            _record("template_encode_ok", False, encode_error)
            return {
                "sample_idx": sample_idx,
                "task_id": task_id,
                "passed": False,
                "failures": failures,
                "assertions": assertions,
            }

    assert encoded is not None
    input_ids: List[int] = list(encoded["input_ids"])
    labels: List[int] = list(encoded["labels"])
    total_tokens = len(input_ids)
    has_pixel_values = ("pixel_values" in encoded) and (encoded["pixel_values"] is not None)

    supervised_indices = [i for i, lab in enumerate(labels) if lab != -100]
    masked_indices = [i for i, lab in enumerate(labels) if lab == -100]
    supervised_ids = [input_ids[i] for i in supervised_indices]
    masked_ids = [input_ids[i] for i in masked_indices]

    supervised_count = len(supervised_ids)
    masked_count = len(masked_ids)
    labels_match_input = all(labels[i] == input_ids[i] for i in supervised_indices)
    is_contiguous_tail = (
        supervised_count > 0
        and supervised_indices == list(range(supervised_indices[0], total_tokens))
    )

    decoded_supervised_raw = tokenizer.decode(supervised_ids, skip_special_tokens=False)
    decoded_supervised_clean = tokenizer.decode(supervised_ids, skip_special_tokens=True)
    decoded_masked_head = tokenizer.decode(masked_ids[:160], skip_special_tokens=False)

    # Assertion 1: supervised > 0, masked > 0, alignment, contiguous tail
    _record(
        "1_token_counts_and_contiguous_tail",
        (
            total_tokens == len(labels)
            and supervised_count > 0
            and masked_count > 0
            and labels_match_input
            and is_contiguous_tail
        ),
        (
            f"total={total_tokens}, supervised={supervised_count}, masked={masked_count}, "
            f"labels_match_input={labels_match_input}, contiguous_tail={is_contiguous_tail}, "
            f"supervised_span=[{supervised_indices[0] if supervised_indices else -1}..{supervised_indices[-1] if supervised_indices else -1}]"
        ),
    )

    # Assertion 2: Turn 2 required & forbidden markers in decoded supervised text
    if mode == "visual":
        required_markers = [
            "<visual_observation>",
            "</visual_observation>",
            "<edit_plan>",
            "</edit_plan>",
            "buildScene",
        ]
        missing_markers = [m for m in required_markers if m not in decoded_supervised_clean]
        _record(
            "2_turn2_required_markers_present",
            len(missing_markers) == 0,
            f"required={required_markers}, missing={missing_markers}",
        )
    else:
        required_markers = ["<edit_plan>", "</edit_plan>", "buildScene"]
        missing_markers = [m for m in required_markers if m not in decoded_supervised_clean]
        vis_obs_hits = _VISUAL_OBS_RE.findall(decoded_supervised_clean)
        _record(
            "2_turn2_novis_markers_and_zero_visual_obs",
            len(missing_markers) == 0 and len(vis_obs_hits) == 0,
            f"required={required_markers}, missing={missing_markers}, forbidden_visual_observation_hits={vis_obs_hits}",
        )

    # Assertion 3: ZERO leakage from Turn 1, System, User 1, or User 2
    v1_unique_lines = _extract_unique_lines(asst1_text, asst2_text, min_len=14, limit=15)
    sys_unique_lines = _extract_unique_lines(sys_text, asst2_text, min_len=18, limit=10)
    user1_unique_lines = _extract_unique_lines(user1_text, asst2_text, min_len=16, limit=10)
    user2_unique_lines = _extract_unique_lines(user2_text, asst2_text, min_len=16, limit=10)

    if not user1_unique_lines and len(user1_text.strip()) >= 12 and user1_text.strip() not in asst2_text:
        user1_unique_lines.append(user1_text.strip()[:48])
    if not sys_unique_lines and len(sys_text.strip()) >= 12 and sys_text.strip() not in asst2_text:
        sys_unique_lines.append(sys_text.strip()[:48])
    if not user2_unique_lines and len(user2_text.strip()) >= 12 and user2_text.strip() not in asst2_text:
        user2_unique_lines.append(user2_text.strip()[:48])

    leaked_v1 = [s for s in v1_unique_lines if s in decoded_supervised_clean]
    leaked_sys = [s for s in sys_unique_lines if s in decoded_supervised_clean]
    leaked_u1 = [s for s in user1_unique_lines if s in decoded_supervised_clean]
    leaked_u2 = [s for s in user2_unique_lines if s in decoded_supervised_clean]
    leaked_role_headers = [
        hdr for hdr in ("<|im_start|>system", "<|im_start|>user", "<|im_start|>assistant")
        if hdr in decoded_supervised_raw
    ]
    no_leakage = not (leaked_v1 or leaked_sys or leaked_u1 or leaked_u2 or leaked_role_headers)
    _record(
        "3_zero_turn1_and_prompt_leakage",
        no_leakage,
        (
            f"checked_unique(v1={len(v1_unique_lines)}, sys={len(sys_unique_lines)}, "
            f"u1={len(user1_unique_lines)}, u2={len(user2_unique_lines)}); "
            f"leaked(v1={len(leaked_v1)}, sys={len(leaked_sys)}, u1={len(leaked_u1)}, "
            f"u2={len(leaked_u2)}, headers={leaked_role_headers})"
        ),
    )

    # Assertion 4: Image/vision placeholder token check (mode-specific)
    img_token_count = sum(1 for t in input_ids if t == image_token_id) if image_token_id is not None else 0
    all_vision_tokens = sum(1 for t in input_ids if t in vision_id_set)
    supervised_vision_tokens = sum(
        1 for t, lab in zip(input_ids, labels) if (t in vision_id_set) and (lab != -100)
    )
    if mode == "visual":
        _record(
            "4_image_tokens_fully_masked_and_bounded",
            img_token_count > 0 and img_token_count <= image_max_token_num and supervised_vision_tokens == 0,
            (
                f"image_token_id={image_token_id}, image_tokens={img_token_count} "
                f"(limit={image_max_token_num}), supervised_vision_tokens={supervised_vision_tokens}, "
                f"has_pixel_values={has_pixel_values}"
            ),
        )
    else:
        _record(
            "4_novis_zero_image_and_vision_tokens",
            img_token_count == 0 and all_vision_tokens == 0 and supervised_vision_tokens == 0 and (not has_pixel_values),
            (
                f"image_token_id={image_token_id}, image_tokens={img_token_count}, "
                f"all_vision_tokens={all_vision_tokens}, supervised_vision_tokens={supervised_vision_tokens}, "
                f"has_pixel_values={has_pixel_values}"
            ),
        )

    # Assertion 5: No unexpected truncation of Turn 2 completion (exact round-trip parity + EOS)
    asst2_stripped = asst2_text.strip()
    decoded_stripped = decoded_supervised_clean.strip()
    exact_turn2_match = (decoded_stripped == asst2_stripped)
    tail_probe = asst2_stripped[-60:] if len(asst2_stripped) >= 60 else asst2_stripped
    tail_present = tail_probe in decoded_stripped
    has_eos_supervised = "<|im_end|>" in decoded_supervised_raw
    _record(
        "5_no_turn2_truncation_and_exact_parity",
        (not exceeded_max_length) and exact_turn2_match and tail_present and has_eos_supervised,
        (
            f"total_tokens={total_tokens}/{max_length}, exceeded_max_length={exceeded_max_length}, "
            f"exact_turn2_parity={exact_turn2_match} (decoded_chars={len(decoded_stripped)} vs "
            f"target_chars={len(asst2_stripped)}), tail_present={tail_present}, eos_supervised={has_eos_supervised}"
        ),
    )

    return {
        "sample_idx": sample_idx,
        "task_id": task_id,
        "passed": len(failures) == 0,
        "total_tokens": total_tokens,
        "supervised_tokens": supervised_count,
        "masked_tokens": masked_count,
        "image_tokens": img_token_count,
        "supervised_vision_tokens": supervised_vision_tokens,
        "has_pixel_values": has_pixel_values,
        "exceeded_max_length": exceeded_max_length,
        "encode_error": encode_error,
        "assertions": assertions,
        "failures": failures,
        "decoded_supervised_raw": decoded_supervised_raw,
        "decoded_masked_head": decoded_masked_head,
    }


def _build_histogram_buckets(arr: np.ndarray, max_length: int) -> List[Tuple[str, int]]:
    """Build clean length histogram buckets adapting cleanly to max_length (default 7680)."""
    if max_length >= 7680:
        return [
            ("<2048", int(np.sum(arr < 2048))),
            ("2048-3071", int(np.sum((arr >= 2048) & (arr < 3072)))),
            ("3072-4095", int(np.sum((arr >= 3072) & (arr < 4096)))),
            ("4096-5119", int(np.sum((arr >= 4096) & (arr < 5120)))),
            ("5120-6143", int(np.sum((arr >= 5120) & (arr < 6144)))),
            (f"6144-{max_length}", int(np.sum((arr >= 6144) & (arr <= max_length)))),
            (f">{max_length}", int(np.sum(arr > max_length))),
        ]
    return [
        ("<2048", int(np.sum(arr < 2048))),
        ("2048-3071", int(np.sum((arr >= 2048) & (arr < 3072)))),
        ("3072-4095", int(np.sum((arr >= 3072) & (arr < 4096)))),
        ("4096-5119", int(np.sum((arr >= 4096) & (arr < 5120)))),
        (f"5120-{max_length}", int(np.sum((arr >= 5120) & (arr <= max_length)))),
        (f">{max_length}", int(np.sum(arr > max_length))),
    ]


def _compute_length_stats(
    split_name: str,
    raw_records: List[Dict[str, Any]],
    swift_dataset: Any,
    template: Any,
    processor: Any,
    max_length: int,
    image_max_token_num: int,
    mode: str,
) -> Dict[str, Any]:
    """Scan ALL samples in a split to compute exact token length & mask/modality statistics."""
    vision_ids = _get_vision_special_token_ids(processor, template.tokenizer)
    image_token_id = vision_ids.get("image_token_id", vision_ids.get("<|image_pad|>"))
    vision_id_set = set(vision_ids.values())

    total_lengths: List[int] = []
    supervised_lengths: List[int] = []
    image_token_counts: List[int] = []
    exceeding_records: List[Dict[str, Any]] = []
    encode_errors: List[Dict[str, Any]] = []
    zero_supervised_count = 0
    supervised_vision_leak_count = 0
    novis_visual_obs_leak_records: List[str] = []
    novis_nonzero_image_records: List[str] = []

    prev_max_len = template.max_length
    prev_trunc = template.truncation_strategy
    template.max_length = None
    template.truncation_strategy = "raise"

    try:
        for idx in range(len(swift_dataset)):
            raw_rec = raw_records[idx] if idx < len(raw_records) else {}
            meta = raw_rec.get("meta") or {}
            task_id = str(meta.get("task_id", f"{split_name}_{idx}"))
            try:
                enc = template.encode(swift_dataset[idx])
                ids = enc["input_ids"]
                labs = enc["labels"]
                n_tot = len(ids)
                n_sup = sum(1 for lab in labs if lab != -100)
                n_img = sum(1 for t in ids if t == image_token_id) if image_token_id is not None else 0
                n_vis_all = sum(1 for t in ids if t in vision_id_set)
                n_vis_sup = sum(1 for t, lab in zip(ids, labs) if (t in vision_id_set) and (lab != -100))

                total_lengths.append(n_tot)
                supervised_lengths.append(n_sup)
                image_token_counts.append(n_img)
                if n_sup == 0:
                    zero_supervised_count += 1
                if n_vis_sup > 0:
                    supervised_vision_leak_count += 1
                if n_tot > max_length:
                    exceeding_records.append({"idx": idx, "task_id": task_id, "tokens": n_tot})

                if mode == "novis":
                    if n_img > 0 or n_vis_all > 0:
                        novis_nonzero_image_records.append(task_id)
                    msgs = raw_rec.get("messages") or []
                    asst2 = str(msgs[4].get("content", "")) if len(msgs) > 4 else ""
                    if _VISUAL_OBS_RE.search(asst2):
                        novis_visual_obs_leak_records.append(task_id)
            except Exception as exc:
                encode_errors.append({"idx": idx, "task_id": task_id, "error": f"{exc.__class__.__name__}: {exc}"})
    finally:
        template.max_length = prev_max_len
        template.truncation_strategy = prev_trunc

    if not total_lengths:
        return {
            "split": split_name,
            "count": 0,
            "encode_errors": encode_errors,
            "histogram": {},
        }

    arr = np.asarray(total_lengths, dtype=np.int64)
    sup_arr = np.asarray(supervised_lengths, dtype=np.int64)
    img_arr = np.asarray(image_token_counts, dtype=np.int64)

    buckets = _build_histogram_buckets(arr, max_length)
    n_exceed = len(exceeding_records)
    pct_exceed = round(100.0 * n_exceed / len(total_lengths), 4)
    n_exceed_6144 = int(np.sum(arr > 6144))
    n_exceed_7680 = int(np.sum(arr > 7680))

    return {
        "split": split_name,
        "count": len(total_lengths),
        "raw_jsonl_count": len(raw_records),
        "min": int(np.min(arr)),
        "mean": round(float(np.mean(arr)), 2),
        "p50": round(float(np.percentile(arr, 50)), 2),
        "p95": round(float(np.percentile(arr, 95)), 2),
        "p99": round(float(np.percentile(arr, 99)), 2),
        "max": int(np.max(arr)),
        "max_length_limit": max_length,
        "num_exceeding_max_length": n_exceed,
        "pct_exceeding_max_length": pct_exceed,
        "num_exceeding_7680": n_exceed_7680,
        "pct_exceeding_7680": round(100.0 * n_exceed_7680 / len(total_lengths), 4),
        "num_exceeding_6144": n_exceed_6144,
        "exceeding_records": exceeding_records[:25],
        "supervised_tokens_min": int(np.min(sup_arr)),
        "supervised_tokens_mean": round(float(np.mean(sup_arr)), 2),
        "supervised_tokens_max": int(np.max(sup_arr)),
        "image_tokens_min": int(np.min(img_arr)),
        "image_tokens_max": int(np.max(img_arr)),
        "image_tokens_exceeding_limit": int(np.sum(img_arr > (0 if mode == "novis" else image_max_token_num))),
        "novis_nonzero_image_samples": len(novis_nonzero_image_records),
        "novis_visual_obs_leak_samples": len(novis_visual_obs_leak_records),
        "novis_visual_obs_leak_ids": novis_visual_obs_leak_records[:25],
        "zero_supervised_samples": zero_supervised_count,
        "supervised_vision_leak_samples": supervised_vision_leak_count,
        "encode_errors_count": len(encode_errors),
        "encode_errors": encode_errors[:10],
        "histogram": dict(buckets),
    }


def _run_negative_control_check(
    raw_rec: Dict[str, Any],
    swift_row: Dict[str, Any],
    processor: Any,
    template_type: str,
    max_length: int,
    image_max_token_num: int,
    mode: str,
) -> Dict[str, Any]:
    """Negative self-test: encode with `loss_scale='default'` and prove our verifier catches Turn 1 leakage."""
    from swift.template import get_template

    bad_template = get_template(
        processor,
        template_type=template_type,
        loss_scale="default",
        max_length=max_length,
        truncation_strategy="raise",
    )
    bad_template.set_mode("train")
    res = _inspect_single_sample(
        sample_idx=0,
        raw_rec=raw_rec,
        swift_row=swift_row,
        template=bad_template,
        processor=processor,
        max_length=max_length,
        image_max_token_num=image_max_token_num,
        mode=mode,
    )
    caught = (not res["passed"]) and (not res["assertions"]["3_zero_turn1_and_prompt_leakage"]["passed"])
    return {
        "caught_turn1_leakage_under_default_loss_scale": caught,
        "default_mode_supervised_tokens": res.get("supervised_tokens"),
        "default_mode_failures": res.get("failures", []),
    }


def _format_audit_txt(report: Dict[str, Any]) -> str:
    lines: List[str] = []
    sep = "=" * 84
    sub = "-" * 84
    lines.append(sep)
    lines.append(f"PHASE 4a: MANDATORY PRE-TRAIN LOSS MASK & SEQUENCE LENGTH AUDIT ({report['mode'].upper()})")
    lines.append(sep)
    lines.append(f"Timestamp (UTC)      : {report['timestamp_utc']}")
    lines.append(f"Mode                 : {report['mode']}")
    lines.append(f"Overall Verdict      : {'PASSED' if report['passed'] else 'FAILED'}")
    lines.append(f"Synthetic Smoke Mode : {report['synthetic_smoke']}")
    cfg = report["config"]
    lines.append(f"Student Model        : {cfg['model_id']}")
    lines.append(f"Template Type        : {cfg['template_type']}")
    lines.append(f"Loss Scale           : {cfg['loss_scale']}")
    lines.append(f"IMAGE_MAX_TOKEN_NUM  : {cfg['image_max_token_num']}")
    lines.append(f"max_length           : {cfg['max_length']}")
    lines.append(f"truncation_strategy  : {cfg['truncation_strategy']}")
    lines.append(f"Train File           : {cfg['train_file']}")
    lines.append(f"Val File             : {cfg['val_file']}")
    vers = report["env_versions"]
    lines.append("Packages             : " + ", ".join(f"{k}=={v}" for k, v in vers.items()))
    lines.append("")

    if report["failures"]:
        lines.append("!!! FAILURES DETECTED !!!")
        for fmsg in report["failures"]:
            lines.append(f"  - {fmsg}")
        lines.append("")

    for split_key in ("train_stats", "val_stats"):
        st = report.get(split_key)
        if not st:
            continue
        lines.append(sub)
        lines.append(f"FULL SPLIT LENGTH & MASK SCAN: {st['split'].upper()} (N={st.get('count', 0)})")
        lines.append(sub)
        if st.get("count", 0) == 0:
            lines.append("  [EMPTY OR MISSING SPLIT]")
            lines.append("")
            continue
        lines.append(
            f"  Total Tokens     : min={st['min']}, mean={st['mean']}, p50={st['p50']}, "
            f"p95={st['p95']}, p99={st['p99']}, max={st['max']}"
        )
        lines.append(
            f"  Exceeding {st['max_length_limit']}   : {st['num_exceeding_max_length']} / {st['count']} "
            f"({st['pct_exceeding_max_length']:.2f}%)"
        )
        lines.append(
            f"  Supervised Tokens: min={st['supervised_tokens_min']}, "
            f"mean={st['supervised_tokens_mean']}, max={st['supervised_tokens_max']}"
        )
        lines.append(
            f"  Image Tokens     : min={st['image_tokens_min']}, max={st['image_tokens_max']} "
            f"(exceeding limit={st['image_tokens_exceeding_limit']})"
        )
        lines.append(
            f"  Safety Counters  : zero_supervised={st['zero_supervised_samples']}, "
            f"vision_token_leaks={st['supervised_vision_leak_samples']}, "
            f"encode_errors={st['encode_errors_count']}"
        )
        if report["mode"] == "novis":
            lines.append(
                f"  NoVis Purity     : nonzero_image_samples={st['novis_nonzero_image_samples']}, "
                f"visual_obs_leak_samples={st['novis_visual_obs_leak_samples']}"
            )
        lines.append("  Length Histogram :")
        max_cnt = max(st["histogram"].values()) if st["histogram"] else 1
        for bucket, cnt in st["histogram"].items():
            bar_len = int(math.ceil(30 * cnt / max(1, max_cnt))) if cnt > 0 else 0
            lines.append(f"    {bucket:>10s} : {cnt:>4d}  {'#' * bar_len}")
        if st.get("exceeding_records"):
            lines.append(f"  Exceeding IDs    : {st['exceeding_records']}")
        lines.append("")

    if report.get("negative_control"):
        nc = report["negative_control"]
        lines.append(sub)
        lines.append("NEGATIVE CONTROL SELF-TEST (loss_scale='default' MUST FAIL LEAKAGE CHECK)")
        lines.append(sub)
        lines.append(
            f"  Caught Turn 1 leakage under loss_scale='default': "
            f"{nc['caught_turn1_leakage_under_default_loss_scale']} "
            f"(supervised_tokens={nc.get('default_mode_supervised_tokens')})"
        )
        lines.append("")

    lines.append(sub)
    lines.append(f"DETAILED SAMPLE-BY-SAMPLE DECODED MASK INSPECTION (first {len(report['inspected_samples'])} samples)")
    lines.append(sub)
    for item in report["inspected_samples"]:
        lines.append(
            f"\n--- Sample #{item['sample_idx']} | task_id={item['task_id']} | "
            f"verdict={'PASS' if item['passed'] else 'FAIL'} ---"
        )
        lines.append(
            f"  Tokens: total={item.get('total_tokens')}, supervised={item.get('supervised_tokens')}, "
            f"masked={item.get('masked_tokens')}, image_tokens={item.get('image_tokens')}, "
            f"supervised_vision_tokens={item.get('supervised_vision_tokens')}, "
            f"has_pixel_values={item.get('has_pixel_values')}"
        )
        for aname, ares in item.get("assertions", {}).items():
            mark = "PASS" if ares["passed"] else "FAIL"
            lines.append(f"  [{mark}] {aname}: {ares['detail']}")
        dec_sup = item.get("decoded_supervised_raw", "")
        lines.append("  >>> EXACT DECODED SUPERVISED TEXT (labels != -100) [BEGIN] >>>")
        lines.append(dec_sup)
        lines.append("  <<< EXACT DECODED SUPERVISED TEXT (labels != -100) [END] <<<")

    lines.append("")
    lines.append(sep)
    return "\n".join(lines) + "\n"


def parse_cli() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Phase 4a: Verify ms-swift Qwen3-VL last_round loss mask & sequence lengths (CPU-only)."
    )
    parser.add_argument(
        "--mode",
        type=str,
        choices=("visual", "novis"),
        default="visual",
        help="Dataset/training mode: 'visual' (Model A / G4) or 'novis' (Model B / G_novis).",
    )
    parser.add_argument("--train-file", type=str, default=None, help="Override train JSONL path")
    parser.add_argument("--val-file", type=str, default=None, help="Override val JSONL path")
    parser.add_argument("--num-inspect", type=int, default=3)
    parser.add_argument("--out-txt", type=str, default=None)
    parser.add_argument("--out-json", type=str, default=None)
    parser.add_argument("--config", type=str, default=str(DEFAULT_CONFIG_PATH))
    parser.add_argument("--resolved-models", type=str, default=str(DEFAULT_RESOLVED_PATH))
    parser.add_argument("--model", type=str, default=None, help="Override student model ID/path")
    parser.add_argument(
        "--max-length",
        type=int,
        default=DEFAULT_MAX_LENGTH,
        help=f"Maximum sequence length ceiling (default {DEFAULT_MAX_LENGTH}).",
    )
    parser.add_argument(
        "--synthetic-smoke",
        action="store_true",
        help="Run zero-GPU self-test on 3 synthetic samples in /tmp.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_cli()
    mode = str(args.mode)
    defaults = MODE_DEFAULTS[mode]

    config = _load_yaml(Path(args.config))
    resolved = _load_json(Path(args.resolved_models))
    cache_env = configure_safe_cache_env(config)

    vlm_cfg = config.get("vlm_inference", {}) or {}
    train_cfg = config.get("training", {}) or {}

    image_max_token_num = int(vlm_cfg.get("image_max_token_num", 1024))
    max_length = int(args.max_length)
    loss_scale = str(train_cfg.get("loss_scale", "last_round"))
    truncation_strategy = str(train_cfg.get("truncation_strategy", "delete"))

    os.environ["IMAGE_MAX_TOKEN_NUM"] = str(image_max_token_num)
    os.environ["USE_SWIFT_V5"] = str(train_cfg.get("use_swift_v5", 0))
    os.environ["USE_HF"] = "1"

    if loss_scale != "last_round":
        raise ValueError(f"SSOT violation: expected loss_scale='last_round', got {loss_scale!r}")

    hw = resolved.get("hardware", {}) or {}
    model_id = str(args.model or hw.get("student_model") or "Qwen/Qwen3-VL-8B-Instruct")

    # Resolve output paths cleanly (protect real outputs/logs/loss_mask_audit* during --synthetic-smoke)
    if args.synthetic_smoke:
        out_txt = Path(args.out_txt) if args.out_txt else defaults["smoke_txt"]
        out_json = Path(args.out_json) if args.out_json else defaults["smoke_json"]
    else:
        out_txt = Path(args.out_txt) if args.out_txt else defaults["out_txt"]
        out_json = Path(args.out_json) if args.out_json else defaults["out_json"]

    out_txt.parent.mkdir(parents=True, exist_ok=True)
    out_json.parent.mkdir(parents=True, exist_ok=True)

    # Import ms-swift AFTER setting CUDA_VISIBLE_DEVICES="" and safe cache env
    from swift.dataset import load_dataset
    from swift.model import get_model_info_meta, get_model_processor
    from swift.template import get_template

    model_info, model_meta = get_model_info_meta(
        model_id_or_path=model_id,
        use_hf=True,
        download_model=False,
    )
    template_type = str(model_meta.template)
    _, processor = get_model_processor(
        model_id_or_path=model_id,
        load_model=False,
        use_hf=True,
    )
    template = get_template(
        processor,
        template_type=template_type,
        loss_scale=loss_scale,
        max_length=max_length,
        truncation_strategy="raise" if truncation_strategy == "delete" else truncation_strategy,
    )
    template.set_mode("train")

    if getattr(template.loss_scale, "base_strategy", None) != "last_round":
        raise RuntimeError(
            f"Template loss_scale.base_strategy expected 'last_round', got {getattr(template.loss_scale, 'base_strategy', None)!r}"
        )

    tmp_ctx = tempfile.TemporaryDirectory(prefix=f"threejs_mask_smoke_{mode}_") if args.synthetic_smoke else None
    try:
        if args.synthetic_smoke:
            assert tmp_ctx is not None
            train_path, val_path = _build_synthetic_smoke_datasets(Path(tmp_ctx.name), mode=mode)
        else:
            train_path = Path(args.train_file) if args.train_file else defaults["train_file"]
            val_path = Path(args.val_file) if args.val_file else defaults["val_file"]

        if not train_path.is_file():
            raise FileNotFoundError(f"Training JSONL not found: {train_path}")

        raw_train = _read_jsonl(train_path)
        if not raw_train:
            raise ValueError(f"Training JSONL is empty: {train_path}")

        swift_train_ds, _ = load_dataset([str(train_path)], split_dataset_ratio=0.0, shuffle=False)
        if len(swift_train_ds) != len(raw_train):
            raise RuntimeError(
                f"ms-swift load_dataset row count mismatch for train: "
                f"raw={len(raw_train)} vs swift={len(swift_train_ds)}"
            )

        raw_val: List[Dict[str, Any]] = []
        swift_val_ds = None
        if val_path.is_file():
            raw_val = _read_jsonl(val_path)
            if raw_val:
                swift_val_ds, _ = load_dataset([str(val_path)], split_dataset_ratio=0.0, shuffle=False)
                if len(swift_val_ds) != len(raw_val):
                    raise RuntimeError(
                        f"ms-swift load_dataset row count mismatch for val: "
                        f"raw={len(raw_val)} vs swift={len(swift_val_ds)}"
                    )

        # 1. Inspect first --num-inspect training samples with all strict assertions
        num_inspect = min(max(1, int(args.num_inspect)), len(raw_train))
        inspected: List[Dict[str, Any]] = []
        failures: List[str] = []

        for idx in range(num_inspect):
            res = _inspect_single_sample(
                sample_idx=idx,
                raw_rec=raw_train[idx],
                swift_row=swift_train_ds[idx],
                template=template,
                processor=processor,
                max_length=max_length,
                image_max_token_num=image_max_token_num,
                mode=mode,
            )
            inspected.append(res)
            failures.extend(res.get("failures", []))

        # 2. Full length & safety scan across ALL train and val samples
        train_stats = _compute_length_stats(
            split_name="train",
            raw_records=raw_train,
            swift_dataset=swift_train_ds,
            template=template,
            processor=processor,
            max_length=max_length,
            image_max_token_num=image_max_token_num,
            mode=mode,
        )
        val_stats = (
            _compute_length_stats(
                split_name="val",
                raw_records=raw_val,
                swift_dataset=swift_val_ds,
                template=template,
                processor=processor,
                max_length=max_length,
                image_max_token_num=image_max_token_num,
                mode=mode,
            )
            if swift_val_ds is not None
            else None
        )

        # Split-wide strict safety assertions (including `>max_length count == 0`)
        for st in [s for s in (train_stats, val_stats) if s is not None]:
            if st["encode_errors_count"] > 0:
                failures.append(f"[{st['split']}] {st['encode_errors_count']} sample(s) failed template.encode()")
            if st["zero_supervised_samples"] > 0:
                failures.append(f"[{st['split']}] {st['zero_supervised_samples']} sample(s) had 0 supervised tokens")
            if st["supervised_vision_leak_samples"] > 0:
                failures.append(
                    f"[{st['split']}] {st['supervised_vision_leak_samples']} sample(s) had vision tokens with labels != -100"
                )
            if st["num_exceeding_max_length"] > 0:
                failures.append(
                    f"[{st['split']}] {st['num_exceeding_max_length']} sample(s) exceed max_length={max_length} "
                    f"(expected 0; max={st['max']}, sample_ids={[r['task_id'] for r in st['exceeding_records'][:5]]})"
                )
            if mode == "visual":
                if st["image_tokens_exceeding_limit"] > 0:
                    failures.append(
                        f"[{st['split']}] {st['image_tokens_exceeding_limit']} sample(s) exceeded IMAGE_MAX_TOKEN_NUM={image_max_token_num}"
                    )
            else:
                if st["novis_nonzero_image_samples"] > 0 or st["image_tokens_max"] > 0:
                    failures.append(
                        f"[{st['split']}] novis mode detected vision/image tokens in {st['novis_nonzero_image_samples']} sample(s) "
                        f"(image_tokens_max={st['image_tokens_max']})"
                    )
                if st["novis_visual_obs_leak_samples"] > 0:
                    failures.append(
                        f"[{st['split']}] novis mode detected `<visual_observation>` tag in {st['novis_visual_obs_leak_samples']} "
                        f"Assistant Turn 2 target(s): {st['novis_visual_obs_leak_ids'][:5]}"
                    )

        # 3. Negative control check (always run on sample 0: prove `loss_scale='default'` catches Turn 1 leakage!)
        negative_control = _run_negative_control_check(
            raw_rec=raw_train[0],
            swift_row=swift_train_ds[0],
            processor=processor,
            template_type=template_type,
            max_length=max_length,
            image_max_token_num=image_max_token_num,
            mode=mode,
        )
        if not negative_control["caught_turn1_leakage_under_default_loss_scale"]:
            failures.append("Negative control failed: verifier did NOT catch Turn 1 leakage under loss_scale='default'")

        passed = len(failures) == 0

        report: Dict[str, Any] = {
            "timestamp_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "mode": mode,
            "max_length": max_length,
            "passed": passed,
            "synthetic_smoke": bool(args.synthetic_smoke),
            "config": {
                "mode": mode,
                "model_id": model_id,
                "model_dir": str(model_info.model_dir),
                "template_type": template_type,
                "loss_scale": loss_scale,
                "image_max_token_num": image_max_token_num,
                "processor_global_vars": getattr(processor, "global_vars", None),
                "max_length": max_length,
                "truncation_strategy": truncation_strategy,
                "train_file": str(train_path),
                "val_file": str(val_path) if val_path.is_file() else None,
                "num_inspect": num_inspect,
                "cache_env": cache_env,
            },
            "env_versions": {
                "ms-swift": _pkg_version("ms-swift"),
                "transformers": _pkg_version("transformers"),
                "datasets": _pkg_version("datasets"),
                "trl": _pkg_version("trl"),
                "peft": _pkg_version("peft"),
                "torch": _pkg_version("torch"),
                "qwen-vl-utils": _pkg_version("qwen-vl-utils"),
            },
            "failures": failures,
            "train_stats": train_stats,
            "val_stats": val_stats,
            "negative_control": negative_control,
            "inspected_samples": [
                {
                    "sample_idx": item["sample_idx"],
                    "task_id": item["task_id"],
                    "passed": item["passed"],
                    "total_tokens": item.get("total_tokens"),
                    "supervised_tokens": item.get("supervised_tokens"),
                    "masked_tokens": item.get("masked_tokens"),
                    "image_tokens": item.get("image_tokens"),
                    "supervised_vision_tokens": item.get("supervised_vision_tokens"),
                    "has_pixel_values": item.get("has_pixel_values"),
                    "exceeded_max_length": item.get("exceeded_max_length"),
                    "assertions": item.get("assertions"),
                    "failures": item.get("failures"),
                    "decoded_supervised_preview": (item.get("decoded_supervised_raw", "")[:500]),
                }
                for item in inspected
            ],
        }

        out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        report_for_txt = dict(report)
        report_for_txt["inspected_samples"] = inspected
        audit_txt = _format_audit_txt(report_for_txt)
        out_txt.write_text(audit_txt, encoding="utf-8")

        print(f"[04a_verify_loss_mask] Mode={mode} | Verdict: {'PASSED' if passed else 'FAILED'}")
        print(
            f"[04a_verify_loss_mask] Train N={train_stats['count']}: "
            f"min={train_stats.get('min')}, mean={train_stats.get('mean')}, "
            f"p95={train_stats.get('p95')}, p99={train_stats.get('p99')}, max={train_stats.get('max')}, "
            f">{max_length}: {train_stats.get('num_exceeding_max_length')} ({train_stats.get('pct_exceeding_max_length')}%), "
            f"image_tokens_max={train_stats.get('image_tokens_max')}"
        )
        if val_stats and val_stats.get("count", 0) > 0:
            print(
                f"[04a_verify_loss_mask] Val   N={val_stats['count']}: "
                f"min={val_stats.get('min')}, mean={val_stats.get('mean')}, "
                f"p99={val_stats.get('p99')}, max={val_stats.get('max')}, "
                f">{max_length}: {val_stats.get('num_exceeding_max_length')} ({val_stats.get('pct_exceeding_max_length')}%), "
                f"image_tokens_max={val_stats.get('image_tokens_max')}"
            )
        print(
            f"[04a_verify_loss_mask] Negative control (loss_scale='default' caught): "
            f"{negative_control['caught_turn1_leakage_under_default_loss_scale']}"
        )
        print(f"[04a_verify_loss_mask] Audit TXT : {out_txt}")
        print(f"[04a_verify_loss_mask] Audit JSON: {out_json}")
        if not passed:
            print("[04a_verify_loss_mask] FAILURES:")
            for fmsg in failures:
                print(f"  * {fmsg}")
            return 1
        return 0
    finally:
        if tmp_ctx is not None:
            tmp_ctx.cleanup()


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception:
        traceback.print_exc()
        sys.exit(1)
