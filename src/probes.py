"""Deterministic StateProbe 0-100 scorer, JS extractor, edit distance, and diagnostic PNG utilities.

Implements deterministic 0-100 StateProbe scoring and hard-gate validation.
"""

from __future__ import annotations

import copy
import difflib
import math
import re
import textwrap
from pathlib import Path
from typing import Any, Sequence

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# Font Loading Helpers
# ---------------------------------------------------------------------------
_BOLD_SANS_CANDIDATES = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
)
_REG_SANS_CANDIDATES = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSans.ttf",
)
_MONO_CANDIDATES = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
    "/usr/share/fonts/truetype/freefont/FreeMono.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
)


def load_best_font(size: int, bold: bool = True, mono: bool = False) -> ImageFont.ImageFont:
    """Load a crisp TrueType font if available on Linux, falling back to Pillow default."""
    if mono:
        candidates = _MONO_CANDIDATES + _REG_SANS_CANDIDATES
    elif bold:
        candidates = _BOLD_SANS_CANDIDATES + _REG_SANS_CANDIDATES
    else:
        candidates = _REG_SANS_CANDIDATES + _BOLD_SANS_CANDIDATES

    for path in candidates:
        if Path(path).is_file():
            try:
                return ImageFont.truetype(path, size=size)
            except OSError:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


# ---------------------------------------------------------------------------
# Image Pixel Statistics & MAD
# ---------------------------------------------------------------------------
def compute_pixel_stats_single(img: Image.Image) -> tuple[float, float]:
    """Compute (rgb_std, foreground_ratio) for a single RGB image.

    Background color is estimated as the most frequent quantized (bin=8) RGB color.
    Pixels whose max channel deviation from that dominant bin center exceeds 15 are
    counted as foreground.
    """
    rgb = img.convert("RGB")
    arr = np.asarray(rgb, dtype=np.float32)  # (H, W, 3)
    if arr.size == 0:
        return 0.0, 0.0

    rgb_std = float(np.std(arr))

    # Quantize to 32 levels per channel (bin width 8) -> single int key in [0, 32767]
    q = (arr.astype(np.int32) // 8).clip(0, 31)
    keys = (q[:, :, 0] << 10) | (q[:, :, 1] << 5) | q[:, :, 2]
    vals, counts = np.unique(keys, return_counts=True)
    dom_key = int(vals[int(np.argmax(counts))])
    bg_r = ((dom_key >> 10) & 31) * 8 + 4
    bg_g = ((dom_key >> 5) & 31) * 8 + 4
    bg_b = (dom_key & 31) * 8 + 4
    bg = np.array([bg_r, bg_g, bg_b], dtype=np.float32)

    max_diff = np.max(np.abs(arr - bg), axis=2)
    fg_ratio = float(np.mean(max_diff > 15.0))
    return round(rgb_std, 4), round(fg_ratio, 4)


def compute_pixel_stats_4view(quadrants: Sequence[Image.Image]) -> tuple[float, float]:
    """Compute (rgb_std_4view, foreground_ratio_4view) on raw un-badged 4-view quadrants."""
    if not quadrants:
        return 0.0, 0.0
    arrays = [np.asarray(q.convert("RGB"), dtype=np.float32) for q in quadrants]
    stacked = np.concatenate([a.reshape(-1, 3) for a in arrays], axis=0)
    rgb_std = float(np.std(stacked))
    fg_ratios = [compute_pixel_stats_single(q)[1] for q in quadrants]
    fg_mean = float(np.mean(fg_ratios))
    return round(rgb_std, 4), round(fg_mean, 4)


def compute_image_mad(img_a: Image.Image, img_b: Image.Image) -> float:
    """Compute RGB Mean Absolute Difference (0-255 scale) between two images."""
    a = np.asarray(img_a.convert("RGB"), dtype=np.float32)
    b = np.asarray(img_b.convert("RGB"), dtype=np.float32)
    if a.shape != b.shape:
        img_b_resized = img_b.convert("RGB").resize((a.shape[1], a.shape[0]), Image.BILINEAR)
        b = np.asarray(img_b_resized, dtype=np.float32)
    return float(np.mean(np.abs(a - b)))


# ---------------------------------------------------------------------------
# Schema 3.4 Factory & Deterministic 0-100 StateProbe Scorer
# ---------------------------------------------------------------------------
def make_empty_probe_report(
    task_id: str,
    output_dir: str | Path,
    **overrides: Any,
) -> dict[str, Any]:
    """Construct a complete Schema 3.4 probe report dict with safe defaults."""
    out = Path(output_dir).resolve()
    report: dict[str, Any] = {
        "task_id": str(task_id),
        "exec_ok": False,
        "timed_out": False,
        "non_blank_ok": False,
        "has_nan": False,
        "external_requests_blocked": [],
        "page_errors": [],
        "console_errors": [],
        "webgl_context_lost": False,
        "mesh_count": 0,
        "triangle_count": 0,
        "scene_bbox": {"min": [0.0, 0.0, 0.0], "max": [0.0, 0.0, 0.0], "size": [0.0, 0.0, 0.0]},
        "floating_groups": [],
        "sunken_groups": [],
        "clipping_pairs": [],
        "hero_framing_coverage": {"width_ratio": 0.0, "height_ratio": 0.0, "out_of_bounds": False},
        "pixel_stats": {
            "rgb_std_4view": 0.0,
            "foreground_ratio_4view": 0.0,
            "rgb_std_hero": 0.0,
            "foreground_ratio_hero": 0.0,
        },
        "ui_controls_count": 0,
        "ui_controls_tested": 0,
        "ui_controls_responsive": 0,
        "ui_control_mads": [],
        "score_breakdown": {
            "geometry_richness": 0.0,
            "grounding_vertical": 0.0,
            "anti_clipping": 0.0,
            "framing_coverage": 0.0,
            "ui_responsiveness": 0.0,
        },
        "probe_score": 0.0,
        "render_time_s": 0.0,
        "artifacts": {
            "diag_4view": str(out / "diag_4view.png"),
            "clean_hero": str(out / "clean_hero.png"),
            "code_js": str(out / "scene.js"),
        },
    }
    for k, v in overrides.items():
        report[k] = v
    return report


def _axis_coverage_score(ratio: float) -> float:
    """Map an NDC coverage ratio to [0, 1], peaking at 1.0 in [0.35, 0.85]."""
    if ratio <= 0.0:
        return 0.0
    if 0.35 <= ratio <= 0.85:
        return 1.0
    if ratio < 0.35:
        return max(0.0, ratio / 0.35)
    # ratio > 0.85 -> over-zoomed decay
    return max(0.2, 1.0 - ((ratio - 0.85) / 0.15) * 0.7)


def score_probe_report(raw_probe: dict[str, Any]) -> dict[str, Any]:
    """Compute hard gates, 5-component score_breakdown, and 0-100 probe_score.

    Scoring rules:
      - non_blank_ok = (rgb_std_4view > 12.0) and (foreground_ratio_4view > 0.05)
      - Hard gate failure (not exec_ok or not non_blank_ok or has_nan) -> probe_score = 0.0
      - Breakdown weights:
          geometry_richness:  20
          grounding_vertical: 25
          anti_clipping:      20
          framing_coverage:   15
          ui_responsiveness:  20
    """
    report = copy.deepcopy(raw_probe)

    pixel_stats = report.get("pixel_stats") or {}
    rgb_std_4view = float(pixel_stats.get("rgb_std_4view", 0.0))
    fg_ratio_4view = float(pixel_stats.get("foreground_ratio_4view", 0.0))

    exec_ok = bool(report.get("exec_ok", False))
    has_nan = bool(report.get("has_nan", False))
    non_blank_ok = (rgb_std_4view > 12.0) and (fg_ratio_4view > 0.05)
    report["non_blank_ok"] = non_blank_ok

    zero_breakdown = {
        "geometry_richness": 0.0,
        "grounding_vertical": 0.0,
        "anti_clipping": 0.0,
        "framing_coverage": 0.0,
        "ui_responsiveness": 0.0,
    }

    if (not exec_ok) or (not non_blank_ok) or has_nan:
        report["score_breakdown"] = zero_breakdown
        report["probe_score"] = 0.0
        return report

    # 1. geometry_richness (max 20.0)
    mesh_count = max(0, int(report.get("mesh_count", 0)))
    triangle_count = max(0, int(report.get("triangle_count", 0)))
    mesh_pts = 12.0 * min(1.0, math.log1p(mesh_count) / math.log1p(12)) if mesh_count > 0 else 0.0
    tri_pts = 8.0 * min(1.0, math.log1p(triangle_count) / math.log1p(500)) if triangle_count > 0 else 0.0
    geometry_richness = round(min(20.0, mesh_pts + tri_pts), 2)

    # 2. grounding_vertical (max 25.0)
    floating_groups = report.get("floating_groups") or []
    sunken_groups = report.get("sunken_groups") or []
    grounding_penalty = 0.0
    for fg in floating_groups:
        min_y = float(fg.get("min_y", 0.5)) if isinstance(fg, dict) else 0.5
        grounding_penalty += min(10.0, 5.0 + 3.0 * min(max(0.0, min_y), 2.0))
    for sg in sunken_groups:
        min_y = float(sg.get("min_y", -1.0)) if isinstance(sg, dict) else -1.0
        excess = max(0.0, abs(min_y) - 0.5)
        grounding_penalty += min(10.0, 5.0 + 3.0 * min(excess, 2.0))
    grounding_vertical = round(max(0.0, min(25.0, 25.0 - grounding_penalty)), 2)

    # 3. anti_clipping (max 20.0)
    clipping_pairs = report.get("clipping_pairs") or []
    clipping_penalty = 0.0
    for cp in clipping_pairs:
        ov = float(cp.get("overlap_ratio", 0.35)) if isinstance(cp, dict) else 0.35
        clipping_penalty += min(10.0, 5.0 + 6.0 * max(0.0, ov - 0.25))
    anti_clipping = round(max(0.0, min(20.0, 20.0 - clipping_penalty)), 2)

    # 4. framing_coverage (max 15.0)
    framing = report.get("hero_framing_coverage") or {}
    w_ratio = float(framing.get("width_ratio", 0.0))
    h_ratio = float(framing.get("height_ratio", 0.0))
    out_of_bounds = bool(framing.get("out_of_bounds", False))
    if w_ratio <= 0.0 and h_ratio <= 0.0:
        framing_coverage = 0.0
    else:
        cov_pts = 12.0 * (0.5 * _axis_coverage_score(w_ratio) + 0.5 * _axis_coverage_score(h_ratio))
        bounds_pts = 0.0 if out_of_bounds else 3.0
        framing_coverage = round(max(0.0, min(15.0, cov_pts + bounds_pts)), 2)

    # 5. ui_responsiveness (max 20.0)
    ui_count = max(0, int(report.get("ui_controls_count", 0)))
    ui_mads = report.get("ui_control_mads") or []
    if ui_mads and "ui_controls_responsive" not in raw_probe:
        ui_resp = sum(1 for item in ui_mads if isinstance(item, dict) and float(item.get("mad", 0.0)) > 1.5)
    else:
        ui_resp = max(0, int(report.get("ui_controls_responsive", 0)))

    reg_pts = min(2, ui_count) * 3.0  # up to 6.0 for >= 2 controls registered
    resp_pts = min(2, ui_resp) * 7.0  # up to 14.0 for >= 2 responsive controls (mad > 1.5)
    ui_responsiveness = round(max(0.0, min(20.0, reg_pts + resp_pts)), 2)

    breakdown = {
        "geometry_richness": geometry_richness,
        "grounding_vertical": grounding_vertical,
        "anti_clipping": anti_clipping,
        "framing_coverage": framing_coverage,
        "ui_responsiveness": ui_responsiveness,
    }
    total = round(max(0.0, min(100.0, sum(breakdown.values()))), 2)

    report["score_breakdown"] = breakdown
    report["probe_score"] = total
    return report


# ---------------------------------------------------------------------------
# JavaScript Code Extraction
# ---------------------------------------------------------------------------
_FENCE_RE = re.compile(
    r"```([a-zA-Z0-9_+-]*)[ \t]*\r?\n(.*?)```",
    re.DOTALL,
)
_JS_LANG_TAGS = {"javascript", "js", "mjs", "ecmascript", "es6", "jsx", "ts", "typescript"}


def extract_js_code(text: str | None) -> str:
    """Extract the Three.js `buildScene` JavaScript code block from model text output."""
    if not text or not isinstance(text, str):
        return ""

    matches = _FENCE_RE.findall(text)
    if matches:
        candidates: list[tuple[int, int, str]] = []
        for idx, (lang, body) in enumerate(matches):
            code = body.strip()
            if not code:
                continue
            tag = lang.strip().lower()
            has_build_scene = ("buildScene" in code)
            is_js_tag = (tag in _JS_LANG_TAGS)
            is_untagged = (tag == "")

            # Priority tier:
            # 4: JS tag + buildScene
            # 3: untagged + buildScene
            # 2: any tag + buildScene
            # 1: JS tag without buildScene
            # 0: untagged fallback
            if has_build_scene and is_js_tag:
                priority = 4
            elif has_build_scene and is_untagged:
                priority = 3
            elif has_build_scene:
                priority = 2
            elif is_js_tag:
                priority = 1
            elif is_untagged:
                priority = 0
            else:
                continue
            candidates.append((priority, idx, code))

        if candidates:
            # Highest priority; break ties by preferring later block (e.g., final code over snippet)
            candidates.sort(key=lambda item: (item[0], item[1]))
            return candidates[-1][2]

    # Fallback: unfenced raw code containing `export [async] function buildScene`
    export_match = re.search(r"export\s+(?:async\s+)?function\s+buildScene\b", text)
    if export_match:
        return text[export_match.start() :].strip()

    # Handle truncated unclosed fence (e.g. ```javascript\n... without closing ```)
    open_fence = re.search(r"```(?:javascript|js|mjs)?[ \t]*\r?\n(.*)$", text, re.DOTALL)
    if open_fence:
        return open_fence.group(1).strip()

    return text.strip()


# ---------------------------------------------------------------------------
# Normalized Character-Level Edit Distance
# ---------------------------------------------------------------------------
def normalized_edit_distance(code_a: str | None, code_b: str | None) -> float:
    """Return normalized character-level edit distance in [0.0, 1.0].

    0.0 means identical strings; 1.0 means completely disjoint.
    """
    a = (code_a or "").replace("\r\n", "\n")
    b = (code_b or "").replace("\r\n", "\n")
    if a == b:
        return 0.0
    if not a or not b:
        return 1.0
    ratio = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
    dist = 1.0 - ratio
    return float(max(0.0, min(1.0, round(dist, 6))))


# ---------------------------------------------------------------------------
# Crash / Timeout Diagnostic Placeholder PNG
# ---------------------------------------------------------------------------
def generate_error_placeholder_png(
    error_summary: str,
    out_path: str | Path,
    size: tuple[int, int] = (1024, 1024),
) -> str:
    """Create a legible high-contrast diagnostic error PNG for crashed/timed-out scenes."""
    width, height = int(size[0]), int(size[1])
    out = Path(out_path).resolve()
    out.parent.mkdir(parents=True, exist_ok=True)

    img = Image.new("RGB", (width, height), color=(24, 14, 18))
    draw = ImageDraw.Draw(img)

    # Subtle diagnostic border frame
    draw.rectangle([8, 8, width - 9, height - 9], outline=(220, 60, 70), width=4)

    # Top red alert header banner
    banner_h = max(68, int(height * 0.095))
    draw.rectangle([10, 10, width - 11, 10 + banner_h], fill=(165, 28, 38))

    title_size = max(20, int(width * 0.032))
    subtitle_size = max(14, int(width * 0.019))
    body_size = max(14, int(width * 0.019))

    title_font = load_best_font(title_size, bold=True)
    sub_font = load_best_font(subtitle_size, bold=False)
    body_font = load_best_font(body_size, bold=False, mono=True)

    draw.text((28, 22), "RENDER FAILED / DIAGNOSTIC ERROR PLACEHOLDER", fill=(255, 255, 255), font=title_font)
    draw.text(
        (28, 22 + title_size + 8),
        "Fix the JS syntax/runtime/timeout error below and regenerate a valid buildScene() module.",
        fill=(255, 220, 220),
        font=sub_font,
    )

    # Error summary panel box
    panel_top = 10 + banner_h + 24
    panel_bottom = height - 48
    draw.rectangle(
        [24, panel_top, width - 24, panel_bottom],
        fill=(34, 22, 28),
        outline=(120, 55, 65),
        width=2,
    )

    summary_text = (error_summary or "Unknown render failure (no error message captured).").strip()
    # Wrap lines cleanly to fit panel width
    approx_char_w = max(7.5, body_size * 0.62)
    max_chars = max(36, int((width - 96) / approx_char_w))

    wrapped_lines: list[str] = []
    for raw_line in summary_text.splitlines():
        if not raw_line.strip():
            wrapped_lines.append("")
            continue
        chunks = textwrap.wrap(
            raw_line,
            width=max_chars,
            replace_whitespace=False,
            drop_whitespace=False,
            break_long_words=True,
            break_on_hyphens=False,
        )
        wrapped_lines.extend(chunks or [""])

    line_h = int(body_size * 1.42)
    max_lines = max(1, (panel_bottom - panel_top - 40) // line_h)
    if len(wrapped_lines) > max_lines:
        wrapped_lines = wrapped_lines[: max_lines - 1] + ["... [truncated error output] ..."]

    y = panel_top + 20
    for line in wrapped_lines:
        draw.text((40, y), line, fill=(255, 232, 232), font=body_font)
        y += line_h

    # Footer
    footer_font = load_best_font(max(12, int(width * 0.015)), bold=False)
    draw.text(
        (28, height - 34),
        f"Offline Three.js Sandbox | Placeholder {width}x{height} | exec_ok=False | probe_score=0.0",
        fill=(180, 140, 150),
        font=footer_font,
    )

    img.save(out, format="PNG")
    return str(out)
