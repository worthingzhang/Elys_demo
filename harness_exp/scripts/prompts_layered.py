"""Layered 3-Stage Prompt Templates & Strict Variable-Isolation Builders (harness_exp).

Prompt builders for the 3-layer incremental visual harness experiment:
  - Shared Stage 1 (`buildLayer1`): pure text, establishes ground/environment, base lights,
    primary structural skeleton, initial hero camera, and populates `registry`.
  - Group B (`Stage 2 & 3` Blind Incremental): pure text ONLY (task brief + accepted prior
    layer code(s) + strictly neutral `registry_manifest.json`). ZERO images, ZERO `<image>`,
    ZERO `<visual_check>`, ZERO heuristic defect warnings.
  - Group C (`Stage 2 & 3` See-As-You-Build): 100% character-for-character identical shared
    text context as Group B, PLUS ONLY:
      (1) the single latest valid `diag_4view.png` (sliding 1-image window, NEVER stacking
          older images, NEVER passing an error placeholder PNG), and
      (2) a concise 2-4 sentence `<visual_check>...</visual_check>` instruction keeping
          already well-placed parts untouched.
  - Per-Layer Text-Only Retry (`build_layer_retry_messages`): pure text ONLY (NEVER passes
    an error placeholder PNG even for Group C).
  - Cross-Family Bidirectional Judge (`SYSTEM_HARNESS_JUDGE`, `build_harness_judge_prompt`):
    for `deepseek-ai/DeepSeek-V4.1-Flash` (`enable_thinking=False`).
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.api_client import build_multimodal_user_content  # noqa: E402
from src.probes import extract_js_code  # noqa: E402


# ---------------------------------------------------------------------------
# Gate H2 Red-Line Forbidden Heuristic Terms & Neutral Manifest Sanitizer
# ---------------------------------------------------------------------------

FORBIDDEN_HEURISTIC_TERMS: Tuple[str, ...] = (
    "floating_groups",
    "sunken_groups",
    "clipping_pairs",
    "out_of_bounds",
    "probe_score",
    "floating",
    "clipping",
    "sunken",
    "warning",
    "defect",
)

_NEUTRAL_TOP_KEYS = (
    "active_layers",
    "camera",
    "scene_bbox",
    "registry_objects",
    "ui_controls_registered",
)

_VIS_CHECK_RE = re.compile(r"<visual_check>(.*?)</visual_check>", re.DOTALL | re.IGNORECASE)
_FENCE_RE = re.compile(r"```([a-zA-Z0-9_+-]*)[ \t]*\r?\n(.*?)```", re.DOTALL)
_JS_TAGS = {"javascript", "js", "mjs", "ecmascript", "es6", "jsx", "ts", "typescript"}


def _round_vec3(vec: Any) -> List[float]:
    if not isinstance(vec, (list, tuple)) or len(vec) != 3:
        return [0.0, 0.0, 0.0]
    out: List[float] = []
    for v in vec:
        try:
            out.append(round(float(v), 3))
        except (TypeError, ValueError):
            out.append(0.0)
    return out


def sanitize_neutral_manifest(raw_manifest: Optional[Mapping[str, Any]]) -> Dict[str, Any]:
    """Strictly whitelist ONLY neutral Schema 3.3 coordinate/bounds/camera/UI fields.

    Drops any non-whitelisted fields so heuristic evaluation scores or alerts can NEVER
    leak into Group B or Group C prompts.
    """
    m = raw_manifest if isinstance(raw_manifest, Mapping) else {}
    cam_raw = m.get("camera") if isinstance(m.get("camera"), Mapping) else {}
    bbox_raw = m.get("scene_bbox") if isinstance(m.get("scene_bbox"), Mapping) else {}

    active_layers: List[int] = []
    for item in (m.get("active_layers") or []):
        try:
            active_layers.append(int(item))
        except (TypeError, ValueError):
            continue

    reg_objs: List[Dict[str, Any]] = []
    for obj in (m.get("registry_objects") or []):
        if not isinstance(obj, Mapping):
            continue
        reg_objs.append({
            "key": str(obj.get("key", "")),
            "type": str(obj.get("type", "Object3D")),
            "position": _round_vec3(obj.get("position")),
            "bbox_min": _round_vec3(obj.get("bbox_min")),
            "bbox_max": _round_vec3(obj.get("bbox_max")),
            "bbox_size": _round_vec3(obj.get("bbox_size")),
        })

    ui_names = [str(x) for x in (m.get("ui_controls_registered") or [])]

    try:
        fov_val = round(float(cam_raw.get("fov", 45.0)), 2)
    except (TypeError, ValueError):
        fov_val = 45.0

    clean: Dict[str, Any] = {
        "active_layers": active_layers,
        "camera": {
            "position": _round_vec3(cam_raw.get("position", [8.0, 6.0, 8.0])),
            "target": _round_vec3(cam_raw.get("target", [0.0, 1.0, 0.0])),
            "fov": fov_val,
        },
        "scene_bbox": {
            "min": _round_vec3(bbox_raw.get("min", [0.0, 0.0, 0.0])),
            "max": _round_vec3(bbox_raw.get("max", [0.0, 0.0, 0.0])),
            "size": _round_vec3(bbox_raw.get("size", [0.0, 0.0, 0.0])),
        },
        "registry_objects": reg_objs,
        "ui_controls_registered": ui_names,
    }

    # Verify serialized manifest keys contain zero forbidden heuristic fields
    assert tuple(clean.keys()) == _NEUTRAL_TOP_KEYS
    return clean


def find_forbidden_terms(text: str) -> List[str]:
    """Return any Gate H2 forbidden heuristic words present in `text` (case-insensitive)."""
    low = (text or "").lower()
    hits: List[str] = []
    for term in FORBIDDEN_HEURISTIC_TERMS:
        if re.search(rf"\b{re.escape(term)}\b", low):
            hits.append(term)
    return hits


def format_js_block(code_js: str) -> str:
    return f"```javascript\n{(code_js or '').strip()}\n```"


# ---------------------------------------------------------------------------
# System Prompts (100% Free of Forbidden Heuristic Terms!)
# ---------------------------------------------------------------------------

_LAYERED_SANDBOX_RULES = (
    "You are an expert procedural Three.js 3D scene engineer working in an append-only 3-layer offline sandbox.\n"
    "Hard Sandbox Rules:\n"
    "1. Export strictly the requested layer function: `export function buildLayer{K}(THREE, scene, camera, renderer, controls, ui, registry)` "
    "(optionally returning `{ update(dt, elapsed) {} }`).\n"
    "2. Procedural Three.js ONLY: NO `import` statements, NO external URLs/textures, NO `new THREE.WebGLRenderer`, NO `requestAnimationFrame`.\n"
    "3. Coordinate System: `+Y` is up, `+Z` is front, ground plane is `y = 0`. Seat structural bases flush at `y = 0`, "
    "nest stacked or interior parts inside their parent `THREE.Group`, tag wide ground/water slabs `obj.userData.isGround = true`, "
    "and register every primary `THREE.Group`/`Object3D` you create on the shared `registry` object (e.g., `registry.base = baseGroup`).\n"
    "4. Append-Only Discipline: Later layers execute sequentially AFTER accepted earlier layers in the same `scene` with the shared `registry`. "
    "NEVER recreate or duplicate objects from earlier layers; adjust existing parts only via `registry.<name>.position / rotation / scale` or `camera.position / controls.target`.\n"
    "5. Keep JS concise (40-70 lines, avoid verbose comments and multi-line constructor boilerplate; use compact 1-line mesh/material helpers) so your function is clean, NaN-safe, and completes well below the token limit."
)

SYSTEM_STAGE1 = _LAYERED_SANDBOX_RULES.replace("{K}", "1")

SYSTEM_GROUP_B_STAGE2 = _LAYERED_SANDBOX_RULES.replace("{K}", "2")
SYSTEM_GROUP_B_STAGE3 = _LAYERED_SANDBOX_RULES.replace("{K}", "3")

# Group C shares the EXACT same system rules as Group B (variable isolation!)
SYSTEM_GROUP_C_STAGE2 = SYSTEM_GROUP_B_STAGE2
SYSTEM_GROUP_C_STAGE3 = SYSTEM_GROUP_B_STAGE3

SYSTEM_LAYER_RETRY = (
    "You are a Three.js 3D engineer fixing a single incremental layer module in an offline sandbox.\n"
    "Export strictly `export function buildLayer{K}(THREE, scene, camera, renderer, controls, ui, registry)` "
    "(optional `{ update(dt, elapsed) {} }`). No `import`, external URLs, `WebGLRenderer`, or `requestAnimationFrame`. "
    "Fix the reported JavaScript error or empty render cleanly while keeping prior accepted layers intact. "
    "Keep JS concise (40-70 lines, avoid verbose comments and multi-line constructor boilerplate; use compact helpers) so your function completes cleanly well below the token limit. "
    "Output ONLY one ```javascript``` block."
)


# ---------------------------------------------------------------------------
# Stage 1 (Shared Identically by Group B & Group C)
# ---------------------------------------------------------------------------

def build_stage1_messages(brief: str) -> List[Dict[str, Any]]:
    """Shared Stage 1 pure-text prompt (`buildLayer1`)."""
    user_text = (
        f"## Scene Brief\n{brief.strip()}\n\n"
        "## Stage 1 Goal (`buildLayer1` — Foundation & Primary Structural Skeleton)\n"
        "Build ONLY Layer 1 (~40-70 lines) to establish a clean, solid foundation that Layers 2 and 3 will build upon:\n"
        "- Set `scene.background`, establish the ground/environment slab at `y = 0` (`userData.isGround = true`), "
        "and add base lighting (`THREE.HemisphereLight` + shadow-casting `THREE.DirectionalLight` with `light.castShadow = true; light.shadow.mapSize.set(1024, 1024)`).\n"
        "- Construct the main primary structural skeleton / hero massing with clean proportions and PBR `THREE.MeshStandardMaterial`s.\n"
        "- Set an initial hero 3/4 `camera.position` and `controls.target` that frames the whole structure cleanly.\n"
        "- Register every major `THREE.Group` you create on `registry` using clear descriptive keys (e.g., `registry.ground`, `registry.mainStructure`, `registry.lights`) "
        "so Stages 2 and 3 can attach parts cleanly to their exact world coordinates.\n"
        "- Leave secondary attachments for Stage 2 and fine details/animation/UI controls for Stage 3.\n\n"
        "## Output Format\n"
        "Output ONLY one ```javascript``` block exporting `buildLayer1(THREE, scene, camera, renderer, controls, ui, registry)`."
    )
    return [
        {"role": "system", "content": SYSTEM_STAGE1},
        {"role": "user", "content": user_text},
    ]


# ---------------------------------------------------------------------------
# Shared Stage 2 & Stage 3 Context Builder (100% Byte-Identical for B & C!)
# ---------------------------------------------------------------------------

def build_shared_stage_user_context(
    stage: int,
    brief: str,
    prior_layers: Mapping[int, str],
    registry_manifest: Optional[Mapping[str, Any]],
) -> str:
    """Construct the exact shared text context used verbatim by BOTH Group B and Group C."""
    if stage not in (2, 3):
        raise ValueError(f"Incremental stage must be 2 or 3, got {stage}")

    neutral_manifest = sanitize_neutral_manifest(registry_manifest)
    manifest_json = json.dumps(neutral_manifest, indent=2, ensure_ascii=False)

    prior_sections: List[str] = []
    for k in sorted(prior_layers.keys()):
        code_k = (prior_layers[k] or "").strip()
        if code_k:
            prior_sections.append(f"### Accepted Layer {k} (`layer{k}.js`)\n{format_js_block(code_k)}")

    if prior_sections:
        prior_text = "\n\n".join(prior_sections)
    else:
        prior_text = (
            "(No prior layer persisted; initialize ground at y=0, base lights, camera, and primary structure "
            "cleanly inside this layer and register them on `registry`.)"
        )

    if stage == 2:
        stage_goal = (
            "## Stage 2 Goal (`buildLayer2` — Secondary Components & Spatial Assembly)\n"
            "Write ONLY incremental Layer 2 (~40-70 lines) executing on top of the accepted Layer 1 scene:\n"
            "- Add the secondary architectural, mechanical, natural, or prop components required by the brief, "
            "aligning their positions directly to the world coordinates and bounding boxes in `registry` / the manifest above.\n"
            "- Nest sub-parts inside grounded parent `THREE.Group`s and register every new primary group on `registry`.\n"
            "- If needed, apply only conservative tweaks to existing `registry.<name>.position / rotation / scale` or `camera.position / controls.target`.\n"
            "- NEVER rewrite or recreate Layer 1 geometry; leave fine surface polish, animation, and UI controls for Stage 3."
        )
    else:
        stage_goal = (
            "## Stage 3 Goal (`buildLayer3` — Fine Details, Lighting/Material Polish, Animation & Interactive UI)\n"
            "Write ONLY incremental Layer 3 (~40-70 lines) executing on top of the accepted earlier layers:\n"
            "- Add fine visual details, accent elements, emissive/material contrast, lighting polish, and refined hero camera framing (`camera.position`, `controls.target`).\n"
            "- Implement all required interactive UI controls from the brief (`ui.addSlider`, `ui.addToggle`, `ui.addButton`), "
            "ensuring every callback visibly updates scene objects, lights, materials, or camera immediately.\n"
            "- Optionally return `{ update(dt, elapsed) {} }` for smooth procedural motion.\n"
            "- NEVER rewrite or recreate Layers 1-2; use `registry` handles to animate or adjust existing parts cleanly."
        )

    return (
        f"## Scene Brief\n{brief.strip()}\n\n"
        f"## Accepted Prior Layers (Already Executed — DO NOT Rewrite)\n{prior_text}\n\n"
        f"## Current Scene Registry Manifest (Neutral Coordinates, Bounds & UI Names)\n```json\n{manifest_json}\n```\n\n"
        f"{stage_goal}"
    )


# ---------------------------------------------------------------------------
# Group B (Pure Text Blind Incremental) & Group C (See-As-You-Build Visual)
# ---------------------------------------------------------------------------

def build_group_b_stage_messages(
    stage: int,
    brief: str,
    prior_layers: Mapping[int, str],
    registry_manifest: Optional[Mapping[str, Any]],
) -> List[Dict[str, Any]]:
    """Group B Stage 2/3 pure-text messages (ZERO images, ZERO visual check)."""
    shared_ctx = build_shared_stage_user_context(stage, brief, prior_layers, registry_manifest)
    sys_prompt = SYSTEM_GROUP_B_STAGE2 if stage == 2 else SYSTEM_GROUP_B_STAGE3
    user_text = (
        f"{shared_ctx}\n\n"
        "## Output Format\n"
        f"Output ONLY one ```javascript``` block exporting `buildLayer{stage}(THREE, scene, camera, renderer, controls, ui, registry)` (~40-70 lines)."
    )
    return [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": user_text},
    ]


def build_group_c_stage_messages(
    stage: int,
    brief: str,
    prior_layers: Mapping[int, str],
    registry_manifest: Optional[Mapping[str, Any]],
    image_path: Optional[str | Path],
    *,
    backend: str = "hf",
) -> List[Dict[str, Any]]:
    """Group C Stage 2/3 messages (identical shared context + 1 latest valid diag_4view.png).

    Args:
        stage: 2 or 3.
        brief: Verbatim task brief.
        prior_layers: Dict of accepted prior layer code strings.
        registry_manifest: Neutral manifest dict from the latest valid render.
        image_path: Path to the SINGLE latest valid `diag_4view.png`, or None if no prior
            valid render exists (NEVER pass an error placeholder PNG!).
        backend: `"hf"` for local Qwen3-VL (`{"type": "image", "image": path}`) or
            `"openai"` for SiliconFlow API (`image_url` base64 data URL).
    """
    if backend not in ("hf", "openai"):
        raise ValueError(f"Unsupported backend={backend!r}; expected 'hf' or 'openai'")

    shared_ctx = build_shared_stage_user_context(stage, brief, prior_layers, registry_manifest)
    sys_prompt = SYSTEM_GROUP_C_STAGE2 if stage == 2 else SYSTEM_GROUP_C_STAGE3

    if image_path is not None:
        visual_tail = (
            "## Current 4-View Render & Output Format\n"
            "Attached is the single latest 4-view render of the current scene "
            "(`[1] HERO 3/4`, `[2] FRONT ELEVATION (+Z)`, `[3] TOP-DOWN (1m Grid, X=Red Z=Blue)`, `[4] REAR/ALT ANGLE`).\n"
            "1. First write a concise 2-4 sentence `<visual_check>...</visual_check>` noting concrete composition, alignment, contact, or proportion observations from the 4-view render.\n"
            "2. Keep well-placed existing parts untouched (do NOT disturb parts that already look good); apply only conservative `registry.<name>` or camera tweaks for clear alignment, framing, or proportion issues.\n"
            f"3. Then output one ```javascript``` block exporting `buildLayer{stage}(THREE, scene, camera, renderer, controls, ui, registry)` (~40-70 lines)."
        )
        full_text = f"{shared_ctx}\n\n{visual_tail}"
        resolved_img = str(Path(image_path).resolve())
        if backend == "hf":
            user_content: Any = [
                {"type": "image", "image": resolved_img},
                {"type": "text", "text": f"\n{full_text}"},
            ]
        else:
            user_content = build_multimodal_user_content(full_text, image_paths=[resolved_img])
    else:
        # No prior valid render exists (e.g., Stage 1 rolled back) -> NEVER pass error placeholder PNG!
        fallback_tail = (
            "## Output Format\n"
            "No prior valid render is available yet. First write `<visual_check>No prior valid render available; building incrementally from coordinates.</visual_check>`, "
            f"then output one ```javascript``` block exporting `buildLayer{stage}(THREE, scene, camera, renderer, controls, ui, registry)` (~40-70 lines)."
        )
        user_content = f"{shared_ctx}\n\n{fallback_tail}"

    return [
        {"role": "system", "content": sys_prompt},
        {"role": "user", "content": user_content},
    ]


# ---------------------------------------------------------------------------
# Per-Layer Pure-Text Lightweight Retry (100% Identical for Group B & C!)
# ---------------------------------------------------------------------------

def build_layer_retry_messages(
    stage: int,
    brief: str,
    failed_code: str,
    error_text: str,
    prior_layers: Mapping[int, str],
    registry_manifest: Optional[Mapping[str, Any]],
) -> List[Dict[str, Any]]:
    """Pure-text retry prompt for a single failed layer (NEVER attaches any image!)."""
    if stage not in (1, 2, 3):
        raise ValueError(f"stage must be 1, 2, or 3; got {stage}")

    neutral_manifest = sanitize_neutral_manifest(registry_manifest)
    manifest_json = json.dumps(neutral_manifest, indent=2, ensure_ascii=False)

    prior_sections = [
        f"### Accepted Layer {k} (`layer{k}.js`)\n{format_js_block(prior_layers[k])}"
        for k in sorted(prior_layers.keys())
        if (prior_layers[k] or "").strip()
    ]
    prior_block = "\n\n".join(prior_sections) if prior_sections else "(None)"

    clean_err = " ".join(str(error_text or "Execution failed or rendered blank canvas.").split())[:500]

    user_text = (
        f"## Scene Brief\n{brief.strip()}\n\n"
        f"## Accepted Prior Layers (Unchanged)\n{prior_block}\n\n"
        f"## Current Scene Registry Manifest\n```json\n{manifest_json}\n```\n\n"
        f"## Failed Candidate `buildLayer{stage}` Code\n{format_js_block(failed_code)}\n\n"
        f"## Runtime Feedback\n{clean_err}\n\n"
        f"## Instructions\nFix `buildLayer{stage}` so it executes cleanly and renders visibly in Three.js. "
        f"Output ONLY one corrected ```javascript``` block exporting `buildLayer{stage}(THREE, scene, camera, renderer, controls, ui, registry)` (~40-70 lines)."
    )
    return [
        {"role": "system", "content": SYSTEM_LAYER_RETRY.replace("{K}", str(stage))},
        {"role": "user", "content": user_text},
    ]


# ---------------------------------------------------------------------------
# Cross-Family Bidirectional Visual Judge Prompts (DeepSeek-V4.1-Flash)
# ---------------------------------------------------------------------------

SYSTEM_HARNESS_JUDGE = """\
You are an impartial, expert 3D computer graphics and procedural Three.js scene evaluator.
You will receive a 3D scene brief and rendered images for two anonymous candidates (Candidate A and Candidate B):
  - Image 1: Candidate A — Clean Hero Render (aesthetic 3/4 view)
  - Image 2: Candidate A — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid X=Red Z=Blue, [4] REAR/ALT ANGLE)
  - Image 3: Candidate B — Clean Hero Render (aesthetic 3/4 view)
  - Image 4: Candidate B — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid X=Red Z=Blue, [4] REAR/ALT ANGLE)

Evaluation Rubric (in strict priority order):
1. Render Validity & Brief Faithfulness: Valid, non-blank 3D scene faithfully depicting the requested subject and key elements. Any crashed, blank, or error-banner render MUST lose to a valid 3D scene.
2. 3D Spatial Alignment & Structural Integrity: Inspect [2], [3], and [4] closely for solid y=0 base contact, accurate component connections, symmetry, complete rear geometry, and absence of unintended gaps or interpenetration.
3. Geometric Richness & Proportions: Multi-part procedural detail, clean recognizable silhouettes, and coherent relative scales.
4. Lighting, Materials & Hero Composition: Clear figure-ground readability, balanced lighting/shadows, material contrast, and well-framed hero composition.

Strict Anti-Bias Rules:
- Anti-Position Bias: Candidate A/B order is randomized; evaluate both identically and NEVER favor A or B because of position.
- Anti-Length / Anti-Clutter Bias: Judge strictly on actual rendered 3D spatial & visual quality, not excessive clutter or over-bright washout.
- Tie Policy: Choose "TIE" ONLY when both candidates are genuinely indistinguishable in overall 3D quality (or both failed/blank). If one clearly looks better structured, grounded, complete, or framed, choose it decisively.

Output STRICT raw JSON ONLY (no markdown fences, no extra prose):
{"winner": "A"|"B"|"TIE", "reason": "<concise 1-3 sentence visual comparison referencing specific quadrants [1]-[4]>"}"""


def build_harness_judge_prompt(brief: str) -> str:
    """User prompt sent with 4 PNGs to cross-family DeepSeek-V4.1-Flash judge."""
    return (
        f"## Target 3D Scene Brief\n{brief.strip()}\n\n"
        "## Attached Images (Exact Order)\n"
        "- Image 1: Candidate A — Clean Hero Render\n"
        "- Image 2: Candidate A — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid, [4] REAR/ALT ANGLE)\n"
        "- Image 3: Candidate B — Clean Hero Render\n"
        "- Image 4: Candidate B — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid, [4] REAR/ALT ANGLE)\n\n"
        "Compare Candidate A vs Candidate B strictly on rendered 3D quality across all four rubric criteria. "
        "Order is randomized — ignore position and avoid clutter bias.\n"
        'Return ONLY raw JSON: {"winner": "A"|"B"|"TIE", "reason": "..."}'
    )


# ---------------------------------------------------------------------------
# Output Parsers & Payload Purity Verification Helpers
# ---------------------------------------------------------------------------

def extract_visual_check(raw_text: str) -> str:
    m = _VIS_CHECK_RE.search(raw_text or "")
    return m.group(1).strip() if m else ""


def extract_layer_js(raw_text: str, stage: int) -> str:
    """Extract `buildLayer{stage}` JS code block cleanly from model output."""
    text = (raw_text or "").strip()
    if not text:
        return ""
    fn_name = f"buildLayer{int(stage)}"

    matches = _FENCE_RE.findall(text)
    if matches:
        candidates: List[Tuple[int, int, str]] = []
        for idx, (lang, body) in enumerate(matches):
            code = body.strip()
            if not code:
                continue
            tag = lang.strip().lower()
            has_fn = fn_name in code
            is_js = tag in _JS_TAGS
            is_untagged = tag == ""
            if has_fn and is_js:
                prio = 5
            elif has_fn and is_untagged:
                prio = 4
            elif has_fn:
                prio = 3
            elif is_js:
                prio = 2
            elif is_untagged:
                prio = 1
            else:
                continue
            candidates.append((prio, idx, code))
        if candidates:
            candidates.sort(key=lambda x: (x[0], x[1]))
            return candidates[-1][2]

    exp_m = re.search(rf"export\s+(?:async\s+)?function\s+{fn_name}\b", text)
    if exp_m:
        return text[exp_m.start() :].strip()

    return extract_js_code(text)


def extract_text_and_images_from_messages(messages: Sequence[Mapping[str, Any]]) -> Tuple[str, List[str]]:
    """Return concatenated text content and list of image references from chat messages."""
    texts: List[str] = []
    imgs: List[str] = []
    for msg in messages:
        content = msg.get("content")
        if isinstance(content, str):
            texts.append(content)
        elif isinstance(content, list):
            for block in content:
                btype = block.get("type")
                if btype == "text":
                    texts.append(str(block.get("text", "")))
                elif btype == "image":
                    imgs.append(str(block.get("image", "")))
                elif btype == "image_url":
                    url = str((block.get("image_url") or {}).get("url", ""))
                    imgs.append(url[:80] + ("..." if len(url) > 80 else ""))
    return "\n".join(texts), imgs


def assert_group_b_vs_c_isolation(
    stage: int,
    brief: str,
    prior_layers: Mapping[int, str],
    registry_manifest: Optional[Mapping[str, Any]],
    msgs_b: Sequence[Mapping[str, Any]],
    msgs_c: Sequence[Mapping[str, Any]],
    *,
    expect_c_image: bool = True,
) -> Dict[str, Any]:
    """Programmatically verify Gate H2 strict variable isolation between Group B and Group C."""
    shared_ctx = build_shared_stage_user_context(stage, brief, prior_layers, registry_manifest)
    txt_b, imgs_b = extract_text_and_images_from_messages(msgs_b)
    txt_c, imgs_c = extract_text_and_images_from_messages(msgs_c)

    # 1. Image counts
    assert len(imgs_b) == 0, f"Group B must have 0 images, got {len(imgs_b)}"
    assert "<image>" not in txt_b, "Group B text must not contain <image>"
    assert "<visual_check>" not in txt_b.lower(), "Group B text must not contain <visual_check>"

    expected_c_n = 1 if expect_c_image else 0
    assert len(imgs_c) == expected_c_n, f"Group C expected {expected_c_n} image(s), got {len(imgs_c)}"

    # 2. Exact byte-for-byte shared text context parity (brief + prior_layers + neutral manifest)
    assert shared_ctx in txt_b, "Group B missing exact shared context block"
    assert shared_ctx in txt_c, "Group C missing exact shared context block"
    assert msgs_b[0]["content"] == msgs_c[0]["content"], "Group B & C system prompts must be identical!"

    # 3. Zero forbidden heuristic words outside verbatim task brief & prior layer code
    def _strip_verbatim_inputs(full_txt: str) -> str:
        out = full_txt.replace(brief.strip(), "")
        for code in prior_layers.values():
            if code:
                out = out.replace(code.strip(), "")
        return out

    b_hits = find_forbidden_terms(_strip_verbatim_inputs(txt_b))
    c_hits = find_forbidden_terms(_strip_verbatim_inputs(txt_c))
    assert not b_hits, f"Group B prompt/manifest contains forbidden Gate H2 heuristic terms: {b_hits}"
    assert not c_hits, f"Group C prompt/manifest contains forbidden Gate H2 heuristic terms: {c_hits}"

    return {
        "stage": stage,
        "shared_context_exact_match": True,
        "system_prompt_exact_match": True,
        "group_b_images": len(imgs_b),
        "group_c_images": len(imgs_c),
        "group_b_forbidden_hits": b_hits,
        "group_c_forbidden_hits": c_hits,
    }
