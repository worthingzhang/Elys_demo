"""Isolated offline Three.js headless renderer & StateProbe runner.

Public Python API:
    render_scene(code_js: str, output_dir: str, task_id: str = "scene", timeout_s: int = 25) -> dict

CLI Usage:
    python sandbox/render_worker.py --scene-js path/to/scene.js --output-dir out/ --task-id demo --timeout-s 25

Security & Reliability Guarantees:
  - Runs Playwright/Chromium inside an isolated child process (`start_new_session=True`).
  - Hard timeout (`timeout_s`, default 25s) sends `SIGKILL` to the entire child process group,
    ensuring zero zombie/orphan Chrome or Playwright processes remain.
  - Ephemeral 127.0.0.1 port-0 HTTP server inside child process serving only local harness/vendor/scene.
  - Playwright `page.route("**/*", ...)` aborts ALL non-loopback network requests and logs them
    into `external_requests_blocked`.
  - Uses SwiftShader software WebGL flags and host `/usr/bin/google-chrome` when available.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import io
import json
import os
import shutil
import signal
import socketserver
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SANDBOX_DIR = PROJECT_ROOT / "sandbox"
VENDOR_DIR = SANDBOX_DIR / "vendor"
HARNESS_HTML = SANDBOX_DIR / "harness.html"

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from PIL import Image, ImageDraw  # noqa: E402

from src.probes import (  # noqa: E402
    compute_image_mad,
    compute_pixel_stats_4view,
    compute_pixel_stats_single,
    generate_error_placeholder_png,
    load_best_font,
    make_empty_probe_report,
    score_probe_report,
)

SWIFTSHADER_ARGS = [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--no-sandbox",
    "--disable-dev-shm-usage",
]

QUADRANT_LABELS = [
    "[1] HERO 3/4",
    "[2] FRONT ELEVATION (+Z)",
    "[3] TOP-DOWN (1m Grid, X=Red Z=Blue)",
    "[4] REAR/ALT ANGLE",
]


# ---------------------------------------------------------------------------
# Silent Ephemeral Loopback HTTP Server (127.0.0.1:0)
# ---------------------------------------------------------------------------
class _ThreadedHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def _make_handler(scene_js_path: Path):
    vendor_root = VENDOR_DIR.resolve()
    harness_path = HARNESS_HTML.resolve()
    scene_path = scene_js_path.resolve()

    class SandboxHTTPHandler(http.server.BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
            return  # silent

        def _send_bytes(self, data: bytes, content_type: str, status: int = 200) -> None:
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)

        def do_GET(self) -> None:  # noqa: N802
            parsed = urlparse(self.path)
            rel_path = parsed.path

            if rel_path == "/favicon.ico":
                self.send_response(204)
                self.end_headers()
                return

            if rel_path in ("/", "/harness.html"):
                if harness_path.is_file():
                    self._send_bytes(harness_path.read_bytes(), "text/html; charset=utf-8")
                else:
                    self._send_bytes(b"harness.html not found", "text/plain", status=404)
                return

            if rel_path == "/scene.js":
                if scene_path.is_file():
                    self._send_bytes(scene_path.read_bytes(), "application/javascript; charset=utf-8")
                else:
                    self._send_bytes(b"scene.js not found", "text/plain", status=404)
                return

            if rel_path.startswith("/vendor/"):
                sub = rel_path[len("/vendor/") :]
                target = (vendor_root / sub).resolve()
                # Strict path jail inside sandbox/vendor
                try:
                    target.relative_to(vendor_root)
                except ValueError:
                    self._send_bytes(b"Forbidden", "text/plain", status=403)
                    return
                if target.is_file():
                    suffix = target.suffix.lower()
                    ctype = {
                        ".js": "application/javascript; charset=utf-8",
                        ".mjs": "application/javascript; charset=utf-8",
                        ".json": "application/json; charset=utf-8",
                        ".css": "text/css; charset=utf-8",
                        ".txt": "text/plain; charset=utf-8",
                    }.get(suffix, "application/octet-stream")
                    self._send_bytes(target.read_bytes(), ctype)
                else:
                    self._send_bytes(b"Vendor file not found", "text/plain", status=404)
                return

            self._send_bytes(b"Not Found", "text/plain", status=404)

    return SandboxHTTPHandler


def _start_local_server(scene_js_path: Path) -> tuple[_ThreadedHTTPServer, int, threading.Thread]:
    handler_cls = _make_handler(scene_js_path)
    server = _ThreadedHTTPServer(("127.0.0.1", 0), handler_cls)
    port = int(server.server_address[1])
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.1}, daemon=True)
    thread.start()
    return server, port, thread


# ---------------------------------------------------------------------------
# 4-View Diagnostic Stitching & Crisp Corner Badges
# ---------------------------------------------------------------------------
def _stitch_4view_with_badges(quadrants: list[Image.Image], out_path: Path) -> None:
    """Stitch four 512x512 RGB quadrants into a 1024x1024 PNG with high-contrast labels."""
    canvas = Image.new("RGBA", (1024, 1024), (15, 20, 30, 255))
    offsets = [(0, 0), (512, 0), (0, 512), (512, 512)]

    for img, (ox, oy) in zip(quadrants, offsets):
        q_rgb = img.convert("RGB")
        if q_rgb.size != (512, 512):
            q_rgb = q_rgb.resize((512, 512), Image.LANCZOS)
        canvas.paste(q_rgb.convert("RGBA"), (ox, oy))

    overlay = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Crisp 2px quadrant dividers
    draw.line([(512, 0), (512, 1024)], fill=(220, 230, 245, 220), width=2)
    draw.line([(0, 512), (1024, 512)], fill=(220, 230, 245, 220), width=2)

    font = load_best_font(15, bold=True)
    for label, (ox, oy) in zip(QUADRANT_LABELS, offsets):
        bbox = draw.textbbox((0, 0), label, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        pad_x, pad_y = 10, 6
        x0, y0 = ox + 8, oy + 8
        x1, y1 = x0 + tw + 2 * pad_x, y0 + th + 2 * pad_y

        draw.rounded_rectangle(
            [x0, y0, x1, y1],
            radius=6,
            fill=(10, 15, 26, 228),
            outline=(96, 180, 255, 240),
            width=2,
        )
        draw.text((x0 + pad_x - bbox[0], y0 + pad_y - bbox[1]), label, fill=(255, 255, 255, 255), font=font)

    composed = Image.alpha_composite(canvas, overlay).convert("RGB")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    composed.save(out_path, format="PNG")


# ---------------------------------------------------------------------------
# Browser Resolution Helper
# ---------------------------------------------------------------------------
def _resolve_chrome_executable() -> str | None:
    chrome = Path("/usr/bin/google-chrome")
    if chrome.is_file() and os.access(chrome, os.X_OK):
        return str(chrome)
    return None


def _is_blocked_network_console_msg(text: str) -> bool:
    lower = text.lower()
    return (
        "err_blocked_by_client" in lower
        or ("failed to load resource" in lower and "blocked" in lower)
    )


def _write_json_atomic(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    os.replace(tmp, path)


# ---------------------------------------------------------------------------
# Child Subprocess Execution (Playwright + Loopback HTTP Server)
# ---------------------------------------------------------------------------
def _run_child(scene_js_path: Path, output_dir: Path, task_id: str, timeout_s: int) -> int:
    t0 = time.monotonic()
    out_dir = output_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    diag_4view_path = out_dir / "diag_4view.png"
    clean_hero_path = out_dir / "clean_hero.png"
    report_path = out_dir / "probe_report.json"

    from playwright.sync_api import sync_playwright

    server, port, _srv_thread = _start_local_server(scene_js_path)
    external_requests_blocked: list[str] = []
    page_errors: list[str] = []
    console_errors: list[str] = []
    browser = None

    try:
        with sync_playwright() as p:
            launch_kwargs: dict[str, Any] = {
                "headless": True,
                "args": list(SWIFTSHADER_ARGS),
            }
            chrome_path = _resolve_chrome_executable()
            if chrome_path:
                launch_kwargs["executable_path"] = chrome_path

            browser = p.chromium.launch(**launch_kwargs)
            context = browser.new_context(
                viewport={"width": 768, "height": 768},
                device_scale_factor=1,
            )
            page = context.new_page()
            # Keep Playwright API timeout slightly above parent hard kill so infinite JS loops
            # are cleanly caught as timed_out by parent SIGKILL watchdog, while normal calls work.
            page.set_default_timeout(max(10000, (timeout_s + 5) * 1000))

            # Strict offline network guard: allow ONLY loopback, data:, blob:
            def _route_handler(route) -> None:
                url = route.request.url
                parsed = urlparse(url)
                scheme = (parsed.scheme or "").lower()
                host = (parsed.hostname or "").lower()
                if scheme in ("data", "blob"):
                    route.continue_()
                elif scheme in ("http", "https") and host in ("127.0.0.1", "localhost"):
                    route.continue_()
                else:
                    external_requests_blocked.append(url)
                    route.abort("blockedbyclient")

            page.route("**/*", _route_handler)

            page.on("pageerror", lambda exc: page_errors.append(str(exc)))
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
            )

            url = f"http://127.0.0.1:{port}/harness.html?scene=/scene.js&headless=1"
            page.goto(url, wait_until="domcontentloaded")
            page.wait_for_function("() => window.__HARNESS_STATE__ && window.__HARNESS_STATE__.ready === true")
            # Allow any queued async load error rethrow or fire-and-forget external fetch to register
            page.wait_for_timeout(100)

            harness_state: dict[str, Any] = page.evaluate("() => window.__HARNESS_STATE__")
            load_ok = bool(harness_state.get("loadOk", False))
            load_error = harness_state.get("loadError")
            webgl_lost = bool(harness_state.get("webglContextLost", False))
            runtime_errors = list(harness_state.get("runtimeErrors") or [])

            if load_error and all(load_error not in pe for pe in page_errors):
                page_errors.append(str(load_error))
            for re_msg in runtime_errors:
                if all(re_msg not in pe for pe in page_errors):
                    page_errors.append(str(re_msg))

            fatal_console_errors = [
                c
                for c in console_errors
                if (not _is_blocked_network_console_msg(c)) and ("[HARNESS LOAD ERROR]" not in c)
            ]

            exec_ok = load_ok and (not webgl_lost) and (len(page_errors) == 0) and (len(fatal_console_errors) == 0)

            if not exec_ok:
                summary_lines = [f"Task ID: {task_id}", f"load_ok={load_ok} | webgl_context_lost={webgl_lost}"]
                if page_errors:
                    summary_lines.append("\n--- Page / Runtime Errors ---")
                    summary_lines.extend(page_errors[:6])
                if fatal_console_errors:
                    summary_lines.append("\n--- Console Errors ---")
                    summary_lines.extend(fatal_console_errors[:6])
                if external_requests_blocked:
                    summary_lines.append("\n--- External Requests Blocked ---")
                    summary_lines.extend(external_requests_blocked[:6])
                err_summary = "\n".join(summary_lines)

                generate_error_placeholder_png(err_summary, diag_4view_path, size=(1024, 1024))
                generate_error_placeholder_png(err_summary, clean_hero_path, size=(768, 768))

                raw_report = make_empty_probe_report(
                    task_id=task_id,
                    output_dir=out_dir,
                    exec_ok=False,
                    timed_out=False,
                    external_requests_blocked=external_requests_blocked,
                    page_errors=page_errors,
                    console_errors=console_errors,
                    webgl_context_lost=webgl_lost,
                    render_time_s=round(time.monotonic() - t0, 3),
                )
                scored = score_probe_report(raw_report)
                _write_json_atomic(report_path, scored)
                return 0

            # Scene loaded cleanly -> capture clean_hero (768x768) and 4 diagnostic quadrants (512x512)
            canvas_loc = page.locator("#webgl-canvas")
            page.evaluate("() => window.__HARNESS__.setUIVisible(false)")

            # 1) Clean Hero (768x768)
            page.set_viewport_size({"width": 768, "height": 768})
            page.evaluate("() => window.__HARNESS__.captureMode('clean_hero')")
            hero_bytes = canvas_loc.screenshot(type="png")
            hero_img = Image.open(io.BytesIO(hero_bytes)).convert("RGB")
            if hero_img.size != (768, 768):
                hero_img = hero_img.resize((768, 768), Image.LANCZOS)
            hero_img.save(clean_hero_path, format="PNG")
            rgb_std_hero, fg_ratio_hero = compute_pixel_stats_single(hero_img)

            # 2) Four Diagnostic Quadrants (512x512 each)
            page.set_viewport_size({"width": 512, "height": 512})
            quadrant_imgs: list[Image.Image] = []
            for mode in ("diag_q1", "diag_q2", "diag_q3", "diag_q4"):
                page.evaluate("(m) => window.__HARNESS__.captureMode(m)", mode)
                q_bytes = canvas_loc.screenshot(type="png")
                q_img = Image.open(io.BytesIO(q_bytes)).convert("RGB")
                if q_img.size != (512, 512):
                    q_img = q_img.resize((512, 512), Image.LANCZOS)
                quadrant_imgs.append(q_img)

            # Compute pixel stats on RAW un-badged 4-view images so badges never fake non-blank!
            rgb_std_4view, fg_ratio_4view = compute_pixel_stats_4view(quadrant_imgs)
            _stitch_4view_with_badges(quadrant_imgs, diag_4view_path)

            # 3) Run Deterministic JS Geometry/Grounding/Clipping/Framing StateProbe
            js_probe: dict[str, Any] = page.evaluate("() => window.__HARNESS__.runStateProbe()")

            # 4) Automated UI Control Responsiveness Probe (up to 3 controls, MAD > 1.5)
            page.evaluate("() => window.__HARNESS__.captureMode('diag_q1')")
            ctrl_meta: dict[str, Any] = page.evaluate("() => window.__HARNESS__.probeControls()")
            ctrl_list = list(ctrl_meta.get("controls") or [])
            has_update = bool(ctrl_meta.get("hasUpdate", False))

            baseline_anim_mad = 0.0
            if ctrl_list and has_update:
                b0 = Image.open(io.BytesIO(canvas_loc.screenshot(type="png"))).convert("RGB")
                page.evaluate("() => window.__HARNESS__.stepAnimation(5, 0.05)")
                b1 = Image.open(io.BytesIO(canvas_loc.screenshot(type="png"))).convert("RGB")
                baseline_anim_mad = compute_image_mad(b0, b1)

            ui_control_mads: list[dict[str, Any]] = []
            tested_controls = ctrl_list[:3]
            for ctrl in tested_controls:
                idx = int(ctrl["index"])
                before_img = Image.open(io.BytesIO(canvas_loc.screenshot(type="png"))).convert("RGB")
                trig_res = page.evaluate("(i) => window.__HARNESS__.triggerControl(i)", idx)
                after_img = Image.open(io.BytesIO(canvas_loc.screenshot(type="png"))).convert("RGB")

                mad = 0.0
                if trig_res and trig_res.get("ok"):
                    mad = compute_image_mad(before_img, after_img)
                    if mad <= 1.5 and has_update:
                        step_res = page.evaluate("() => window.__HARNESS__.stepAnimation(5, 0.05)")
                        if step_res and step_res.get("ok"):
                            after_step_img = Image.open(io.BytesIO(canvas_loc.screenshot(type="png"))).convert("RGB")
                            after_anim_mad = compute_image_mad(after_img, after_step_img)
                            anim_diff = abs(after_anim_mad - baseline_anim_mad)
                            denom = max(after_anim_mad, baseline_anim_mad, 1e-6)
                            if anim_diff > 1.5 and (anim_diff / denom) > 0.25:
                                mad = max(mad, anim_diff)
                elif trig_res and trig_res.get("error"):
                    console_errors.append(f"[UI Control '{ctrl['name']}'] {trig_res['error']}")

                page.evaluate("(i) => window.__HARNESS__.restoreControl(i)", idx)
                responsive = bool(mad > 1.5)
                ui_control_mads.append(
                    {
                        "name": str(ctrl["name"]),
                        "type": str(ctrl["type"]),
                        "mad": round(float(mad), 4),
                        "responsive": responsive,
                    }
                )

            # Final state check (in case WebGL context died mid-capture)
            final_state = page.evaluate("() => window.__HARNESS_STATE__")
            webgl_lost = webgl_lost or bool(final_state.get("webglContextLost", False)) or bool(
                js_probe.get("webgl_context_lost", False)
            )
            final_exec_ok = exec_ok and (not webgl_lost) and (len(page_errors) == 0)

            ui_responsive_count = sum(1 for item in ui_control_mads if item["responsive"])

            raw_report = make_empty_probe_report(
                task_id=task_id,
                output_dir=out_dir,
                exec_ok=final_exec_ok,
                timed_out=False,
                has_nan=bool(js_probe.get("has_nan", False)),
                external_requests_blocked=external_requests_blocked,
                page_errors=page_errors,
                console_errors=console_errors,
                webgl_context_lost=webgl_lost,
                mesh_count=int(js_probe.get("mesh_count", 0)),
                triangle_count=int(js_probe.get("triangle_count", 0)),
                scene_bbox=js_probe.get(
                    "scene_bbox",
                    {"min": [0.0, 0.0, 0.0], "max": [0.0, 0.0, 0.0], "size": [0.0, 0.0, 0.0]},
                ),
                floating_groups=list(js_probe.get("floating_groups") or []),
                sunken_groups=list(js_probe.get("sunken_groups") or []),
                clipping_pairs=list(js_probe.get("clipping_pairs") or []),
                hero_framing_coverage=js_probe.get(
                    "hero_framing_coverage",
                    {"width_ratio": 0.0, "height_ratio": 0.0, "out_of_bounds": False},
                ),
                pixel_stats={
                    "rgb_std_4view": rgb_std_4view,
                    "foreground_ratio_4view": fg_ratio_4view,
                    "rgb_std_hero": rgb_std_hero,
                    "foreground_ratio_hero": fg_ratio_hero,
                },
                ui_controls_count=int(js_probe.get("ui_controls_count", len(ctrl_list))),
                ui_controls_tested=len(ui_control_mads),
                ui_controls_responsive=ui_responsive_count,
                ui_control_mads=ui_control_mads,
                render_time_s=round(time.monotonic() - t0, 3),
            )

            scored = score_probe_report(raw_report)
            if not scored["exec_ok"]:
                err_summary = (
                    f"Task ID: {task_id}\nPost-capture failure (webgl_context_lost={webgl_lost})\n"
                    + "\n".join(page_errors[:6])
                )
                generate_error_placeholder_png(err_summary, diag_4view_path, size=(1024, 1024))
                generate_error_placeholder_png(err_summary, clean_hero_path, size=(768, 768))

            _write_json_atomic(report_path, scored)
            return 0
    finally:
        if browser is not None:
            try:
                browser.close()
            except Exception:
                pass
        try:
            server.shutdown()
            server.server_close()
        except Exception:
            pass


# ---------------------------------------------------------------------------
# Process-Group Kill Helper & Public Parent API
# ---------------------------------------------------------------------------
def _kill_process_group(pgid: int) -> None:
    """Send SIGKILL to the entire child process group, never touching our own PGID."""
    try:
        my_pgid = os.getpgid(0)
    except OSError:
        my_pgid = -1
    if pgid <= 0 or pgid == my_pgid:
        return
    try:
        os.killpg(pgid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    except PermissionError:
        pass


def render_scene(
    code_js: str,
    output_dir: str,
    task_id: str = "scene",
    timeout_s: int = 25,
) -> dict[str, Any]:
    """Render a Three.js buildScene() JS module inside an isolated subprocess with SIGKILL watchdog.

    Produces inside `output_dir`:
      - scene.js
      - diag_4view.png (1024x1024, or diagnostic error placeholder PNG)
      - clean_hero.png (768x768, or diagnostic error placeholder PNG)
      - probe_report.json (Schema 3.4)
    """
    t0 = time.monotonic()
    out_dir = Path(output_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    scene_js_path = out_dir / "scene.js"
    diag_4view_path = out_dir / "diag_4view.png"
    clean_hero_path = out_dir / "clean_hero.png"
    report_path = out_dir / "probe_report.json"

    scene_js_path.write_text(code_js if isinstance(code_js, str) else "", encoding="utf-8")
    if report_path.exists():
        report_path.unlink()

    # Dedicated temp dir on /tmp so even SIGKILL leaves zero stale Chromium profile dirs
    child_tmp = tempfile.mkdtemp(prefix="threejs_render_", dir="/tmp")
    child_env = os.environ.copy()
    child_env["TMPDIR"] = child_tmp

    cmd = [
        sys.executable,
        str(Path(__file__).resolve()),
        "--_child",
        "--scene-js",
        str(scene_js_path),
        "--output-dir",
        str(out_dir),
        "--task-id",
        str(task_id),
        "--timeout-s",
        str(int(timeout_s)),
    ]

    timed_out = False
    stdout_text = ""
    stderr_text = ""
    returncode = -1
    proc: subprocess.Popen[str] | None = None

    try:
        proc = subprocess.Popen(
            cmd,
            start_new_session=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            env=child_env,
        )
        try:
            stdout_text, stderr_text = proc.communicate(timeout=float(timeout_s))
            returncode = proc.returncode
        except subprocess.TimeoutExpired:
            timed_out = True
            _kill_process_group(proc.pid)
            try:
                stdout_text, stderr_text = proc.communicate(timeout=5.0)
            except subprocess.TimeoutExpired:
                try:
                    proc.kill()
                except OSError:
                    pass
                proc.wait()
            returncode = proc.returncode if proc.returncode is not None else -9
    finally:
        if proc is not None:
            # Defensively sweep any lingering process in child's PGID
            _kill_process_group(proc.pid)
            try:
                proc.wait(timeout=2.0)
            except Exception:
                pass
        shutil.rmtree(child_tmp, ignore_errors=True)

    elapsed_s = round(time.monotonic() - t0, 3)

    if timed_out:
        err_summary = (
            f"TIMEOUT: Scene '{task_id}' exceeded hard render timeout of {timeout_s}s.\n"
            f"Probable cause: infinite loop (e.g., while(true)) or runaway geometry creation.\n"
            f"Action taken: Process group SIGKILL executed at {elapsed_s:.2f}s (0 lingering processes)."
        )
        generate_error_placeholder_png(err_summary, diag_4view_path, size=(1024, 1024))
        generate_error_placeholder_png(err_summary, clean_hero_path, size=(768, 768))

        raw_report = make_empty_probe_report(
            task_id=task_id,
            output_dir=out_dir,
            exec_ok=False,
            timed_out=True,
            page_errors=[err_summary],
            render_time_s=elapsed_s,
        )
        scored = score_probe_report(raw_report)
        _write_json_atomic(report_path, scored)
        return scored

    if report_path.is_file():
        try:
            report = json.loads(report_path.read_text(encoding="utf-8"))
            report["render_time_s"] = elapsed_s
            # Ensure expected image artifacts exist
            if not diag_4view_path.is_file():
                generate_error_placeholder_png("Missing diag_4view.png artifact", diag_4view_path, size=(1024, 1024))
            if not clean_hero_path.is_file():
                generate_error_placeholder_png("Missing clean_hero.png artifact", clean_hero_path, size=(768, 768))
            _write_json_atomic(report_path, report)
            return report
        except Exception as exc:
            stderr_text = f"{stderr_text}\nFailed to parse probe_report.json: {exc}"

    # Unexpected child crash without writing probe_report.json
    err_summary = (
        f"RENDER WORKER CRASH (exit code {returncode}) for task '{task_id}'.\n"
        f"stderr:\n{(stderr_text or '').strip()[-1500:]}\n"
        f"stdout:\n{(stdout_text or '').strip()[-500:]}"
    ).strip()
    generate_error_placeholder_png(err_summary, diag_4view_path, size=(1024, 1024))
    generate_error_placeholder_png(err_summary, clean_hero_path, size=(768, 768))

    raw_report = make_empty_probe_report(
        task_id=task_id,
        output_dir=out_dir,
        exec_ok=False,
        timed_out=False,
        page_errors=[err_summary],
        render_time_s=elapsed_s,
    )
    scored = score_probe_report(raw_report)
    _write_json_atomic(report_path, scored)
    return scored


# ---------------------------------------------------------------------------
# CLI Entry Point
# ---------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(description="Offline Three.js isolated scene render worker.")
    parser.add_argument("--scene-js", required=True, help="Path to input scene.js module.")
    parser.add_argument("--output-dir", required=True, help="Output directory for PNGs & probe_report.json.")
    parser.add_argument("--task-id", default="scene", help="Task identifier.")
    parser.add_argument("--timeout-s", type=int, default=25, help="Hard render timeout in seconds.")
    parser.add_argument("--_child", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args()

    if args._child:
        return _run_child(
            scene_js_path=Path(args.scene_js),
            output_dir=Path(args.output_dir),
            task_id=args.task_id,
            timeout_s=args.timeout_s,
        )

    code_js = Path(args.scene_js).read_text(encoding="utf-8")
    report = render_scene(
        code_js=code_js,
        output_dir=args.output_dir,
        task_id=args.task_id,
        timeout_s=args.timeout_s,
    )
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
