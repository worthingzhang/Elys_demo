"""Prompt templates and message builders for the 3D Visual Self-Correction Demo.

All prompts strictly enforce the offline Three.js sandbox contract:
    export function buildScene(THREE, scene, camera, renderer, controls, ui)

And maintain 100% prompt-format parity between ms-swift multi-turn SFT training
and G3/G4/G5 evaluation (where G5 differs solely in receiving a neutral gray image).
"""

from __future__ import annotations

import re
from typing import Any

# ---------------------------------------------------------------------------
# Compact Shared Contract Fragment (token-efficient for <=6144 SFT budget)
# ---------------------------------------------------------------------------

_HARNESS_CONTRACT = """\
Sandbox Contract:
1. Export `export function buildScene(THREE, scene, camera, renderer, controls, ui)` (optional `{update(dt,elapsed){}}`). No `import`, URLs, `WebGLRenderer`, or `requestAnimationFrame`; procedural Three.js only.
2. Grounding (+Y up, +Z front, `y=0`): Seat bases at `min.y≈0`. Nest stacked/interior parts (roof, lantern, deck, indoor furniture) INSIDE their grounded parent `THREE.Group` so top-level groups don't float or clip. Tag aerial/orbiting groups `userData.floating=true`, wide ground/water `userData.isGround=true`.
3. Light/Frame: `scene.background`, hemisphere + shadow key light (`l.castShadow=true;l.shadow.mapSize.set(1024,1024)`), PBR `MeshStandardMaterial`s, camera ~2× hero radius (`oob=False`, coverage `0.45–0.75`).
4. UI (>=2): `ui.addSlider(name,min,max,init,step,fn)`, `ui.addToggle(name,init,fn)`, `ui.addButton(name,fn)`; callbacks MUST visibly change pixels immediately.
5. Compact JS: use helper `add(geo,mat,x,y,z,parent)`, minimal comments, ~50–75 lines (<=1,050 tokens), NaN/loop-safe."""


# ---------------------------------------------------------------------------
# System Prompts
# ---------------------------------------------------------------------------

SYSTEM_STUDENT_V1 = (
    "Three.js 3D engineer. Build a rich, compact procedural scene.\n\n"
    + _HARNESS_CONTRACT
    + "\n\nOutput ONLY one ```javascript``` block exporting `buildScene` (~50–75 lines, <=1,050 tokens)."
)


SYSTEM_SFT_MULTITURN = (
    "Three.js 3D visual debugging engineer. Turn 1: write `export function buildScene(THREE,scene,camera,renderer,controls,ui)` "
    "(optional `{update(dt,elapsed){}}`; no imports/URLs/WebGLRenderer/rAF; procedural Three.js only; bases grounded at y=0; "
    "nest stacked/interior parts inside grounded parent `THREE.Group`s; mark aerial `userData.floating=true`, wide ground `userData.isGround=true`; "
    "shadow key+hemisphere light; camera ~2× hero radius `oob=False`; >=2 immediately responsive `ui.addSlider/addToggle/addButton` controls; concise JS). "
    "Turn 2: inspect 4-view render & StateProbe to fix all runtime/spatial/grounding/clipping/framing/lighting/UI flaws and emit strictly 3 parts: "
    "`<visual_observation>` (120–145 words citing [1]–[4] & StateProbe), `<edit_plan>` (3–5 terse 1-line edits), and one repaired ```javascript``` `buildScene` block."
)


SYSTEM_SFT_NOVIS = (
    "Three.js 3D code debugging engineer. Turn 1: write `export function buildScene(THREE,scene,camera,renderer,controls,ui)` "
    "(optional `{update(dt,elapsed){}}`; no imports/URLs/WebGLRenderer/rAF; procedural Three.js only; bases grounded at y=0; "
    "nest stacked/interior parts inside grounded parent `THREE.Group`s; mark aerial `userData.floating=true`, wide ground `userData.isGround=true`; "
    "shadow key+hemisphere light; camera ~2× hero radius `oob=False`; >=2 immediately responsive `ui.addSlider/addToggle/addButton` controls; concise JS). "
    "Turn 2: using ONLY the task brief, your `v1` code, and the numeric StateProbe report, fix all runtime/spatial/grounding/clipping/framing/lighting/UI flaws and emit strictly 2 parts: "
    "`<edit_plan>` (3–5 terse 1-line edits naming groups, axes/coords, lights/materials, camera, or UI) and one complete repaired ```javascript``` `buildScene` block."
)


SYSTEM_TEACHER_REFINE = (
    "You are a senior Three.js visual debugging engineer. Given a scene brief, student `v1` code, "
    "4-view diagnostic render (`[1] HERO 3/4`, `[2] FRONT (+Z)`, `[3] TOP-DOWN 1m Grid X=Red Z=Blue`, `[4] REAR/ALT`, or crash banner), "
    "and StateProbe telemetry, produce a strictly better `v2`.\n\n"
    + _HARNESS_CONTRACT
    + """

Repair Rules:
- Runnable `v1`: fix all StateProbe warnings (`Float`, `Sunk`, `Clip`, `oob`/framing, `DEAD` UI) and visual flaws in [1]–[4] by nesting sub-parts inside grounded parent groups, pulling camera back (`oob=False`), and making UI callbacks visibly mutate pixels; never delete required geometry. If `v1` >=85 cleanly, polish without regression.
- Crashed/Blank/NaN `v1`: diagnose the exact error, then rebuild a complete grounded interactive scene.

Strict 3-Part Output (NOTHING else; TOTAL <=1,550 tokens):
<visual_observation>
120–145 words citing [1]–[4] (or crash banner) and StateProbe metrics; zero hallucinated defects.
</visual_observation>
<edit_plan>
1. ...
2. ...
3. ...
(3–5 terse 1-line edits <=80 words: exact groups, axes/coords, lights/materials, camera, UI.)
</edit_plan>
```javascript
export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Complete repaired module (~55–80 compact lines via add() helper, minimal comments, <=1,150 tokens)
}
```"""
)


SYSTEM_JUDGE = """\
You are an impartial, expert 3D graphics and procedural Three.js scene evaluator.
Given a 3D scene brief and rendered images for two anonymous candidates (Candidate A and Candidate B):
  - Image 1: Candidate A — Clean Hero Render (aesthetic 3/4 view)
  - Image 2: Candidate A — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid X=Red Z=Blue, [4] REAR/ALT ANGLE)
  - Image 3: Candidate B — Clean Hero Render (aesthetic 3/4 view)
  - Image 4: Candidate B — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid X=Red Z=Blue, [4] REAR/ALT ANGLE)

Rubric (priority order):
1. Render Validity & Brief Faithfulness: Valid non-blank 3D scene matching the requested subject, required elements, and lighting mood. A crashed/blank/error-banner render MUST lose to a valid 3D scene.
2. 3D Spatial Grounding & Structural Integrity: Inspect [2], [3], and [4] closely for y=0 grounding, accurate contact/support, symmetry, rear-side completeness, and absence of unintended floating, sinking, or severe clipping.
3. Geometric Richness & Proportions: Believable multi-part procedural silhouettes, clean proportions, and secondary details.
4. Lighting, Materials & Hero Framing: Clear figure-ground contrast, shadows, material variety, and balanced hero framing.

Anti-Bias Rules:
- Anti-Position Bias: Candidate A/B order is randomized; evaluate both symmetrically and NEVER prefer A or B due to position.
- Anti-Length / Anti-Clutter Bias: Judge strictly on actual 3D visual & spatial quality, not UI text length, over-bright washout, or noisy clutter.
- Tie Policy: Choose "TIE" ONLY when both candidates are genuinely indistinguishable in overall quality (or equally failed/blank). If one clearly fixes spatial, grounding, clipping, framing, or lighting flaws visible in the other, pick it decisively.

Output STRICT raw JSON ONLY (no markdown fences, no extra text):
{"winner": "A"|"B"|"TIE", "reason": "<concise 1-3 sentence visual comparison referencing specific quadrants and defects>"}"""


# ---------------------------------------------------------------------------
# Formatting & Probe Summary Helpers
# ---------------------------------------------------------------------------

def format_code_block(code_js: str) -> str:
    """Wrap raw JavaScript code in a canonical fenced ```javascript``` block."""
    cleaned = (code_js or "").strip()
    return f"```javascript\n{cleaned}\n```"


def _fmt_vec3(vec: Any) -> str:
    if not isinstance(vec, (list, tuple)) or len(vec) != 3:
        return "[?, ?, ?]"
    try:
        return f"[{float(vec[0]):.2f}, {float(vec[1]):.2f}, {float(vec[2]):.2f}]"
    except (TypeError, ValueError):
        return "[?, ?, ?]"


def _truncate_str(text: Any, max_len: int = 160) -> str:
    s = " ".join(str(text).split())
    if len(s) <= max_len:
        return s
    return s[: max_len - 3] + "..."


def _is_crashed_or_blank(probe_report: dict[str, Any] | None) -> bool:
    if not probe_report:
        return True
    return (
        not bool(probe_report.get("exec_ok", False))
        or not bool(probe_report.get("non_blank_ok", False))
        or bool(probe_report.get("has_nan", False))
        or bool(probe_report.get("timed_out", False))
    )


def format_probe_summary(probe_report: dict[str, Any] | None) -> str:
    """Produce a compact, deterministic, token-bounded summary of probe_report.json."""
    if not probe_report:
        return "StateProbe Report: UNAVAILABLE (no probe telemetry recorded)."

    exec_ok = bool(probe_report.get("exec_ok", False))
    timed_out = bool(probe_report.get("timed_out", False))
    non_blank_ok = bool(probe_report.get("non_blank_ok", False))
    has_nan = bool(probe_report.get("has_nan", False))
    ctx_lost = bool(probe_report.get("webgl_context_lost", False))
    score = float(probe_report.get("probe_score", 0.0))

    status = "PASS" if (exec_ok and non_blank_ok and not has_nan and not timed_out) else "FAIL"
    flags = f"exec={int(exec_ok)},nonBlank={int(non_blank_ok)}"
    if timed_out:
        flags += ",TIMEOUT"
    if has_nan:
        flags += ",NaN"
    if ctx_lost:
        flags += ",CTX_LOST"

    bd = probe_report.get("score_breakdown") or {}
    bd_str = (
        f"geo={float(bd.get('geometry_richness', 0.0)):.0f}/20,"
        f"gnd={float(bd.get('grounding_vertical', 0.0)):.0f}/25,"
        f"clip={float(bd.get('anti_clipping', 0.0)):.0f}/20,"
        f"frm={float(bd.get('framing_coverage', 0.0)):.0f}/15,"
        f"ui={float(bd.get('ui_responsiveness', 0.0)):.0f}/20"
        if isinstance(bd, dict)
        else ""
    )
    lines: list[str] = [f"Probe:{status} {score:.1f}/100 ({flags}) [{bd_str}]"]

    page_errs = probe_report.get("page_errors") or []
    console_errs = probe_report.get("console_errors") or []
    blocked_reqs = probe_report.get("external_requests_blocked") or []
    if page_errs:
        lines.append("PageErr: " + "; ".join(_truncate_str(e, 110) for e in page_errs[:2]))
    if console_errs:
        lines.append("ConsoleErr: " + "; ".join(_truncate_str(e, 110) for e in console_errs[:2]))
    if blocked_reqs:
        lines.append(f"BlockedReqs({len(blocked_reqs)}): " + ", ".join(_truncate_str(r, 60) for r in blocked_reqs[:2]))

    mesh_count = int(probe_report.get("mesh_count", 0))
    tri_count = int(probe_report.get("triangle_count", 0))
    bbox = probe_report.get("scene_bbox") or {}
    framing = probe_report.get("hero_framing_coverage") or {}
    px = probe_report.get("pixel_stats") or {}
    lines.append(
        f"Geo:m={mesh_count},t={tri_count},min={_fmt_vec3(bbox.get('min'))},size={_fmt_vec3(bbox.get('size'))} | "
        f"Frame:w={float(framing.get('width_ratio', 0.0)):.2f},h={float(framing.get('height_ratio', 0.0)):.2f},"
        f"oob={bool(framing.get('out_of_bounds', False))} | "
        f"Px:std={float(px.get('rgb_std_4view', 0.0)):.0f},fg={float(px.get('foreground_ratio_4view', 0.0)):.2f}"
    )

    floating = probe_report.get("floating_groups") or []
    sunken = probe_report.get("sunken_groups") or []
    clipping = probe_report.get("clipping_pairs") or []
    issue_parts: list[str] = []
    if floating:
        items = ",".join(f"{_truncate_str(g.get('name', '?'), 18)}({float(g.get('min_y', 0.0)):+.1f})" for g in floating[:3])
        issue_parts.append(f"Float({len(floating)}):{items}")
    if sunken:
        items = ",".join(f"{_truncate_str(g.get('name', '?'), 18)}({float(g.get('min_y', 0.0)):+.1f})" for g in sunken[:2])
        issue_parts.append(f"Sunk({len(sunken)}):{items}")
    if clipping:
        items = ",".join(
            f"{_truncate_str(c.get('group_a', '?'), 14)}<>{_truncate_str(c.get('group_b', '?'), 14)}({float(c.get('overlap_ratio', 0.0)):.2f})"
            for c in clipping[:3]
        )
        issue_parts.append(f"Clip({len(clipping)}):{items}")
    lines.append(" | ".join(issue_parts) if issue_parts else "Spatial: 0 floating, 0 sunken, 0 clipping")

    ui_count = int(probe_report.get("ui_controls_count", 0))
    ui_resp = int(probe_report.get("ui_controls_responsive", 0))
    ui_mads = probe_report.get("ui_control_mads") or []
    if ui_mads:
        ctrl_details = ", ".join(
            f"{_truncate_str(c.get('name', '?'), 20)}:{float(c.get('mad', 0.0)):.1f}({'OK' if c.get('responsive') else 'DEAD'})"
            for c in ui_mads[:4]
        )
        lines.append(f"UI({ui_resp}/{ui_count}): {ctrl_details}")
    else:
        lines.append(f"UI({ui_resp}/{ui_count})")

    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Teacher Refine Prompt Builder (Phase 3 Data Synthesis)
# ---------------------------------------------------------------------------

def build_teacher_refine_prompt(
    brief: str,
    v1_code: str,
    probe_report: dict[str, Any] | None,
) -> str:
    """Build the user prompt sent alongside diag_4view.png to the teacher VLM."""
    probe_text = format_probe_summary(probe_report)
    crashed = _is_crashed_or_blank(probe_report)

    if crashed:
        mode_note = (
            "MODE: CRASH / BLANK RECOVERY. "
            "v1 crashed, timed out, had NaN geometry, or rendered blank (see error banner image and errors above). "
            "Diagnose the root cause first, then rebuild a fully runnable, grounded, richly detailed, interactive v2 scene."
        )
    else:
        score = float((probe_report or {}).get("probe_score", 0.0))
        if score >= 85.0:
            mode_note = (
                "MODE: HIGH-QUALITY POLISH. "
                "v1 runs cleanly with a strong score. Inspect [1]–[4] for subtle contact seams, rear detail, "
                "lighting/material richness, or UI responsiveness improvements; apply surgical polish without regressions."
            )
        else:
            mode_note = (
                "MODE: VISUAL & SPATIAL REPAIR. "
                "Inspect quadrants [1]–[4] and StateProbe metrics to fix floating/sunken parts, clipping pairs, "
                "missing elements, framing issues, lighting/material flaws, and unresponsive UI controls while keeping rich geometry."
            )

    return (
        f"## Scene Brief\n{brief.strip()}\n\n"
        f"## Student Initial Code (v1)\n{format_code_block(v1_code)}\n\n"
        f"## StateProbe Telemetry\n{probe_text}\n\n"
        f"## Instructions\n{mode_note}\n"
        "Respond strictly with `<visual_observation>...</visual_observation>` (120–160 words), "
        "`<edit_plan>...</edit_plan>` (3–5 terse 1-line edits <= 95 words), and one complete repaired ```javascript ... ``` module "
        "(~60–95 compact lines using `add()` helper, minimal comments, <= 1,250 tokens; TOTAL <= 1,650 tokens)."
    )


# ---------------------------------------------------------------------------
# Shared SFT Turn-2 & Evaluation Group Builders (G0–G5)
# ---------------------------------------------------------------------------

def build_sft_turn2_user_prompt(probe_report: dict[str, Any] | None) -> str:
    """Return the exact Turn-2 user text shared by ms-swift SFT and G3/G4/G5 eval.

    The `<image>\\n` prefix is prepended in `build_g3_g4_g5_messages` /
    `build_sft_multiturn_record` so this text stays 100% identical across
    ms-swift JSONL training and HF Qwen3-VL inference.
    """
    probe_text = format_probe_summary(probe_report)
    return (
        "4-view render ([1] HERO, [2] FRONT +Z, [3] TOP 1m Grid, [4] REAR; or error banner) & StateProbe:\n"
        f"{probe_text}\n"
        "Diagnose all defects across [1]–[4] and emit `<visual_observation>`, `<edit_plan>`, and repaired ```javascript``` `buildScene`."
    )


def build_g0_messages(brief: str) -> list[dict[str, Any]]:
    """G0 (Base Single-Shot): text brief only, outputs initial v1 code."""
    return [
        {"role": "system", "content": SYSTEM_STUDENT_V1},
        {"role": "user", "content": brief.strip()},
    ]


def build_g1_messages(brief: str, v1_code: str) -> list[dict[str, Any]]:
    """G1 (Base Blind Self-Refine): brief + v1 code only (NO image, NO probe)."""
    turn2_blind = (
        "Review your Three.js `v1` code above WITHOUT any rendered image or StateProbe report. "
        "Check for syntax/runtime bugs, `y = 0` grounding mistakes (floating/sunken primitives), "
        "sibling group clipping, missing brief elements, weak lighting/framing, and non-responsive UI callbacks.\n"
        "Output strictly in 3 parts:\n"
        "1. `<visual_observation>...</visual_observation>` (120–250 words noting no render image is provided and diagnosing suspected code/spatial issues)\n"
        "2. `<edit_plan>...</edit_plan>` (3–5 numbered edits with exact groups, axes/coords, materials/lights, or UI callbacks)\n"
        "3. Complete repaired `buildScene` module in one ```javascript ... ``` block."
    )
    return [
        {"role": "system", "content": SYSTEM_SFT_MULTITURN},
        {"role": "user", "content": brief.strip()},
        {"role": "assistant", "content": format_code_block(v1_code)},
        {"role": "user", "content": turn2_blind},
    ]


def build_g2_messages(
    brief: str,
    v1_code: str,
    probe_report: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """G2 (Base Probe-Only Refine): brief + v1 code + StateProbe text (NO image)."""
    probe_text = format_probe_summary(probe_report)
    turn2_probe = (
        "Here is the StateProbe diagnostic report for your Three.js draft "
        "(no rendered image is provided in this text-only condition):\n\n"
        f"{probe_text}\n\n"
        "Use your `v1` code and the StateProbe telemetry above to diagnose runtime errors, "
        "floating/sunken groups, clipping pairs, framing issues, geometry gaps, and unresponsive UI controls.\n"
        "Output strictly in 3 parts:\n"
        "1. `<visual_observation>...</visual_observation>` (120–250 words noting no render image is provided and citing StateProbe metrics and code coordinates)\n"
        "2. `<edit_plan>...</edit_plan>` (3–5 numbered edits with exact groups, axes/coords, materials/lights, or UI callbacks)\n"
        "3. Complete repaired `buildScene` module in one ```javascript ... ``` block."
    )
    return [
        {"role": "system", "content": SYSTEM_SFT_MULTITURN},
        {"role": "user", "content": brief.strip()},
        {"role": "assistant", "content": format_code_block(v1_code)},
        {"role": "user", "content": turn2_probe},
    ]


def build_g3_g4_g5_messages(
    brief: str,
    v1_code: str,
    probe_report: dict[str, Any] | None,
    image_path: str | None = None,
) -> list[dict[str, Any]]:
    """G3 (Base Visual+Probe), G4 (SFT Visual+Probe), G5 (SFT Gray-Image Ablation).

    Exact same prompt text across SFT training, G3, G4, and G5!
    - When `image_path` is None: returns ms-swift string content `"<image>\\n" + text`.
    - When `image_path` is provided: returns HF Qwen3-VL multimodal content parts with
      exact newline alignment (`[{"type": "image", "image": image_path}, {"type": "text", "text": "\\n" + text}]`).
    """
    turn2_text = build_sft_turn2_user_prompt(probe_report)
    if image_path is None:
        turn2_content: Any = f"<image>\n{turn2_text}"
    else:
        turn2_content = [
            {"type": "image", "image": str(image_path)},
            {"type": "text", "text": f"\n{turn2_text}"},
        ]

    return [
        {"role": "system", "content": SYSTEM_SFT_MULTITURN},
        {"role": "user", "content": brief.strip()},
        {"role": "assistant", "content": format_code_block(v1_code)},
        {"role": "user", "content": turn2_content},
    ]


def build_sft_multiturn_record(
    brief: str,
    v1_code: str,
    probe_report: dict[str, Any] | None,
    assistant_v2_response: str,
    image_path: str,
    meta: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Construct a complete Schema 3.6 ms-swift multi-turn SFT JSONL record."""
    messages = build_g3_g4_g5_messages(brief, v1_code, probe_report, image_path=None)
    messages.append({"role": "assistant", "content": assistant_v2_response.strip()})
    record: dict[str, Any] = {
        "messages": messages,
        "images": [str(image_path)],
    }
    if meta is not None:
        record["meta"] = meta
    return record


# ---------------------------------------------------------------------------
# Matched No-Vision (G_novis) Pure-Text SFT & Eval Builders (Section 4)
# ---------------------------------------------------------------------------

_VIS_OBS_STRIP_RE = re.compile(
    r"<visual_observation>.*?</visual_observation>\s*",
    re.DOTALL | re.IGNORECASE,
)


def build_novis_turn2_user_prompt(probe_report: dict[str, Any] | None) -> str:
    """Pure-text Turn-2 user prompt shared identically by Model B SFT & G_novis eval.

    Contains ZERO `<image>` tags and ZERO visual-render instructions.
    """
    probe_text = format_probe_summary(probe_report)
    return (
        "StateProbe telemetry for your Three.js `v1` code above:\n"
        f"{probe_text}\n"
        "Using ONLY the brief, `v1` code, and StateProbe telemetry above, diagnose all runtime, grounding, "
        "clipping, framing, lighting/material, and UI flaws, and emit strictly `<edit_plan>...</edit_plan>` "
        "followed by the complete repaired ```javascript``` `buildScene` block."
    )


def build_novis_assistant_target(teacher_record: dict[str, Any] | str) -> str:
    """Build exact Turn-2 pure-text assistant target (<edit_plan> + ```javascript``` v2).

    Strips `<visual_observation>...</visual_observation>` completely while preserving
    the exact `<edit_plan>` and fenced `v2` JavaScript code from the teacher trajectory.
    """
    if isinstance(teacher_record, dict):
        edit_plan = (teacher_record.get("edit_plan") or "").strip()
        v2_code = (teacher_record.get("v2_code") or "").strip()
        if edit_plan and v2_code:
            target = f"<edit_plan>\n{edit_plan}\n</edit_plan>\n{format_code_block(v2_code)}"
        else:
            raw = str(teacher_record.get("assistant_v2_response") or teacher_record.get("raw_output") or "")
            target = _VIS_OBS_STRIP_RE.sub("", raw).strip()
    else:
        target = _VIS_OBS_STRIP_RE.sub("", str(teacher_record or "")).strip()

    # Final defensive guarantee: zero <visual_observation> leakage
    if "<visual_observation" in target.lower() or "</visual_observation>" in target.lower():
        raise ValueError("build_novis_assistant_target still contains <visual_observation> tag!")
    return target


def build_g_novis_messages(
    brief: str,
    v1_code: str,
    probe_report: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    """G_novis (Matched No-Vision LoRA SFT): pure-text brief + v1 code + StateProbe."""
    return [
        {"role": "system", "content": SYSTEM_SFT_NOVIS},
        {"role": "user", "content": brief.strip()},
        {"role": "assistant", "content": format_code_block(v1_code)},
        {"role": "user", "content": build_novis_turn2_user_prompt(probe_report)},
    ]


def build_sft_novis_record(
    brief: str,
    v1_code: str,
    probe_report: dict[str, Any] | None,
    teacher_record: dict[str, Any] | str,
) -> dict[str, Any]:
    """Construct pure `{"messages": [...]}` ms-swift no-vision SFT record (NO images key)."""
    messages = build_g_novis_messages(brief, v1_code, probe_report)
    messages.append({"role": "assistant", "content": build_novis_assistant_target(teacher_record)})
    return {"messages": messages}


# ---------------------------------------------------------------------------
# Bidirectional Visual Judge Prompt Builder (Gate 2 & Phase 5 Eval)
# ---------------------------------------------------------------------------

def build_judge_prompt(brief: str) -> str:
    """Build the bidirectional A/B visual comparison prompt (4 images attached)."""
    return (
        f"## Target 3D Scene Brief\n{brief.strip()}\n\n"
        "## Attached Images (in exact order)\n"
        "- Image 1: Candidate A — Clean Hero Render\n"
        "- Image 2: Candidate A — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid, [4] REAR/ALT ANGLE)\n"
        "- Image 3: Candidate B — Clean Hero Render\n"
        "- Image 4: Candidate B — 4-View Diagnostic ([1] HERO 3/4, [2] FRONT ELEVATION (+Z), [3] TOP-DOWN 1m Grid, [4] REAR/ALT ANGLE)\n\n"
        "Compare Candidate A vs Candidate B strictly on rendered 3D quality: "
        "(1) render validity & brief faithfulness, "
        "(2) spatial grounding, contact alignment, symmetry, rear completeness, and lack of floating/sinking/clipping in [2]/[3]/[4], "
        "(3) geometric richness & proportions, and "
        "(4) lighting, materials, and hero framing.\n"
        "Candidate order is randomized — ignore position and avoid length/clutter bias.\n"
        'Return ONLY raw JSON: {"winner": "A"|"B"|"TIE", "reason": "..."}'
    )
