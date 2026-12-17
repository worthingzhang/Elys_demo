#!/usr/bin/env python3
"""Phase 1: Verify offline Three.js vendor files and run mandatory sandbox smoke tests.

Smoke tests written to `outputs/smoke_tests/`:
  1. normal             -> rich grounded interactive cottage (>= 2 working UI controls)
  2. defective_floating -> intentionally floating roof (min_y > 0.12) + blocked external fetch
  3. defective_syntax   -> JS syntax error -> exec_ok=False, page_errors>=1, placeholder PNG
  4. inf_loop           -> while(true){} -> timed_out=True, SIGKILL watchdog, 0 lingering processes
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from PIL import Image  # noqa: E402

from sandbox.render_worker import render_scene  # noqa: E402
from src.probes import extract_js_code, normalized_edit_distance, score_probe_report  # noqa: E402

VENDOR_THREE_DIR = PROJECT_ROOT / "sandbox" / "vendor" / "three"
SMOKE_OUT_DIR = PROJECT_ROOT / "outputs" / "smoke_tests"

# ---------------------------------------------------------------------------
# Built-in Smoke Test Scenes
# ---------------------------------------------------------------------------
NORMAL_COTTAGE_JS = r"""
export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  scene.background = new THREE.Color(0x8ecae6);
  scene.fog = new THREE.Fog(0x8ecae6, 22, 60);

  // Lighting
  const hemiLight = new THREE.HemisphereLight(0xdff4ff, 0x3b5230, 0.9);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.8);
  sunLight.position.set(10, 14, 9);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 45;
  sunLight.shadow.camera.left = -12;
  sunLight.shadow.camera.right = 12;
  sunLight.shadow.camera.top = 12;
  sunLight.shadow.camera.bottom = -12;
  scene.add(sunLight);

  // Ground plane
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x5c8a47, roughness: 0.92 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), groundMat);
  ground.name = 'ground_lawn';
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  // Materials
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8085, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xeadbc8, roughness: 0.78 });
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5b3a24, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xa63a2b, roughness: 0.72 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x8cc9e8,
    emissive: 0xffb347,
    emissiveIntensity: 0.15,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Main Cottage Group (grounded at y = 0)
  const cottage = new THREE.Group();
  cottage.name = 'nordic_cottage';

  // Stone foundation (y: 0.0 -> 0.35)
  const foundation = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 3.6), stoneMat);
  foundation.position.set(0, 0.175, 0);
  foundation.castShadow = true;
  foundation.receiveShadow = true;
  cottage.add(foundation);

  // Cottage walls (y: 0.35 -> 2.65)
  const walls = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.3, 3.2), wallMat);
  walls.position.set(0, 1.5, 0);
  walls.castShadow = true;
  walls.receiveShadow = true;
  cottage.add(walls);

  // Corner timber beams
  for (const sx of [-1.98, 1.98]) {
    for (const sz of [-1.58, 1.58]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.32, 0.18), timberMat);
      beam.position.set(sx, 1.5, sz);
      beam.castShadow = true;
      cottage.add(beam);
    }
  }

  // Front porch step (y: 0.0 -> 0.22)
  const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 0.55), stoneMat);
  step.position.set(0, 0.11, 1.88);
  step.castShadow = true;
  step.receiveShadow = true;
  cottage.add(step);

  // Hinged front door
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.42, 0.35, 1.62);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.55, 0.1), timberMat);
  doorMesh.position.set(0.42, 0.775, 0);
  doorMesh.castShadow = true;
  doorPivot.add(doorMesh);
  cottage.add(doorPivot);

  // Windows (front, back, left, right)
  const winSpecs = [
    [-1.25, 1.55, 1.63, 0],
    [1.25, 1.55, 1.63, 0],
    [-1.1, 1.55, -1.63, Math.PI],
    [1.1, 1.55, -1.63, Math.PI],
    [2.03, 1.55, 0, Math.PI / 2],
    [-2.03, 1.55, 0, -Math.PI / 2],
  ];
  for (const [wx, wy, wz, ry] of winSpecs) {
    const winGroup = new THREE.Group();
    winGroup.position.set(wx, wy, wz);
    winGroup.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.08), timberMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.1), windowMat);
    winGroup.add(frame, pane);
    cottage.add(winGroup);
  }

  // Roof assembly anchored at eave level y = 2.65
  const roofGroup = new THREE.Group();
  roofGroup.name = 'roof_assembly';
  roofGroup.position.set(0, 2.65, 0);

  const roofPrism = new THREE.Mesh(new THREE.ConeGeometry(3.15, 1.65, 4), roofMat);
  roofPrism.rotation.y = Math.PI / 4;
  roofPrism.scale.set(1.08, 1.0, 0.9);
  roofPrism.position.set(0, 0.825, 0);
  roofPrism.castShadow = true;
  roofPrism.receiveShadow = true;
  roofGroup.add(roofPrism);

  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), stoneMat);
  chimney.position.set(1.05, 1.0, -0.45);
  chimney.castShadow = true;
  roofGroup.add(chimney);
  cottage.add(roofGroup);

  scene.add(cottage);

  // Pine Tree builder (each tree grounded cleanly at y = 0)
  function createPineTree(name, x, z, scale) {
    const g = new THREE.Group();
    g.name = name;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 1.2 * scale, 10),
      timberMat
    );
    trunk.position.y = 0.6 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 });
    const tiers = [
      { r: 1.15, h: 1.5, y: 1.75 },
      { r: 0.9, h: 1.35, y: 2.65 },
      { r: 0.6, h: 1.1, y: 3.45 },
    ];
    for (const t of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * scale, t.h * scale, 12), foliageMat);
      cone.position.y = t.y * scale;
      cone.castShadow = true;
      cone.receiveShadow = true;
      g.add(cone);
    }
    g.position.set(x, 0, z);
    return g;
  }

  scene.add(createPineTree('pine_tree_left', -4.3, -1.2, 1.05));
  scene.add(createPineTree('pine_tree_right', 4.4, -1.6, 0.92));

  // Garden Lantern Post (grounded at y = 0, separated from cottage)
  const lanternGroup = new THREE.Group();
  lanternGroup.name = 'garden_lantern';
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.1, 10), timberMat);
  post.position.y = 1.05;
  post.castShadow = true;
  lanternGroup.add(post);

  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3,
    emissive: 0xffaa33,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const lanternHead = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.36), lanternGlassMat);
  lanternHead.position.y = 2.28;
  lanternGroup.add(lanternHead);

  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 4), roofMat);
  lanternCap.rotation.y = Math.PI / 4;
  lanternCap.position.y = 2.62;
  lanternGroup.add(lanternCap);

  const lanternPoint = new THREE.PointLight(0xffb84d, 1.2, 10);
  lanternPoint.position.set(0, 2.28, 0);
  lanternGroup.add(lanternPoint);
  lanternGroup.position.set(2.3, 0, 3.0);
  scene.add(lanternGroup);

  // Stone Walkway (separate stepping stones grounded at y = 0)
  const walkway = new THREE.Group();
  walkway.name = 'stone_walkway';
  for (let i = 0; i < 3; i++) {
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.48, 0.08, 12), stoneMat);
    slab.position.set(0, 0.04, 2.95 + i * 1.05);
    slab.receiveShadow = true;
    walkway.add(slab);
  }
  scene.add(walkway);

  // Camera framing (clean 3/4 view capturing cottage, both pine trees, lantern, and stone walkway)
  camera.position.set(10.8, 7.0, 12.2);
  controls.target.set(0.0, 1.8, 0.3);
  controls.update();

  // Interactive UI Controls (3 verified controls)
  ui.addToggle('Night Mode', false, (isNight) => {
    if (isNight) {
      scene.background.setHex(0x0c162b);
      scene.fog.color.setHex(0x0c162b);
      sunLight.intensity = 0.22;
      sunLight.color.setHex(0x6b8cff);
      hemiLight.intensity = 0.28;
      windowMat.emissiveIntensity = 1.9;
      lanternGlassMat.emissiveIntensity = 2.6;
      lanternPoint.intensity = 4.5;
    } else {
      scene.background.setHex(0x8ecae6);
      scene.fog.color.setHex(0x8ecae6);
      sunLight.intensity = 1.8;
      sunLight.color.setHex(0xfff5e0);
      hemiLight.intensity = 0.9;
      windowMat.emissiveIntensity = 0.15;
      lanternGlassMat.emissiveIntensity = 0.8;
      lanternPoint.intensity = 1.2;
    }
  });

  ui.addSlider('Roof Pitch', 0.6, 1.8, 1.0, 0.05, (pitch) => {
    roofGroup.scale.y = pitch;
  });

  let accentState = false;
  ui.addButton('Toggle Accent & Door', () => {
    accentState = !accentState;
    doorPivot.rotation.y = accentState ? -1.1 : 0.0;
    roofMat.color.setHex(accentState ? 0x1d4e89 : 0xa63a2b);
    wallMat.color.setHex(accentState ? 0xf4e4a6 : 0xeadbc8);
  });

  return {
    update(dt, elapsed) {
      lanternPoint.intensity = Math.max(0.8, lanternPoint.intensity + Math.sin(elapsed * 4.0) * 0.01);
    },
  };
}
"""

DEFECTIVE_FLOATING_JS = r"""
export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  scene.background = new THREE.Color(0x9bc4e2);

  // Attempt an external network leak (MUST be intercepted & aborted by Playwright page.route)
  try {
    fetch('https://example.com/leak-test.png').catch(() => {});
  } catch (e) {}

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(8, 12, 8);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshStandardMaterial({ color: 0x5c8a47, roughness: 0.9 })
  );
  ground.name = 'ground_plane';
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // Grounded walls (y: 0 -> 2.2)
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 2.2, 3.0),
    new THREE.MeshStandardMaterial({ color: 0xe8d7c3 })
  );
  walls.name = 'cottage_walls';
  walls.position.set(0, 1.1, 0);
  scene.add(walls);

  // Intentionally FLOATING roof hovering 2.0m above walls (min_y = 4.2 > 0.12)
  const floatingRoof = new THREE.Group();
  floatingRoof.name = 'floating_roof';
  const roofCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.9, 1.6, 4),
    new THREE.MeshStandardMaterial({ color: 0xb03a2e })
  );
  roofCone.rotation.y = Math.PI / 4;
  roofCone.position.set(0, 5.0, 0); // bottom at y = 4.2
  floatingRoof.add(roofCone);
  scene.add(floatingRoof);

  camera.position.set(7.5, 5.0, 8.5);
  controls.target.set(0, 2.2, 0);
  controls.update();

  ui.addToggle('Switch Roof Color', false, (flag) => {
    roofCone.material.color.setHex(flag ? 0x2266aa : 0xb03a2e);
  });
}
"""

DEFECTIVE_SYNTAX_JS = r"""
export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Intentional JavaScript syntax error
  const broken = (((;
  scene.add(new THREE.Mesh());
}
"""

INF_LOOP_JS = r"""
export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  while (true) {
    // Intentional infinite loop to verify 25s hard SIGKILL watchdog
  }
}
"""


# ---------------------------------------------------------------------------
# Vendor Verification
# ---------------------------------------------------------------------------
def verify_three_vendor() -> dict[str, Any]:
    required_files = [
        VENDOR_THREE_DIR / "build" / "three.module.js",
        VENDOR_THREE_DIR / "build" / "three.core.js",
        VENDOR_THREE_DIR / "examples" / "jsm" / "controls" / "OrbitControls.js",
        VENDOR_THREE_DIR / "VERSION.txt",
    ]
    missing = [str(p) for p in required_files if not p.is_file()]
    if missing:
        raise FileNotFoundError(f"Missing vendored Three.js files: {missing}")

    version = (VENDOR_THREE_DIR / "VERSION.txt").read_text(encoding="utf-8").strip()
    m = re.match(r"^(\d+)\.(\d+)\.(\d+)$", version)
    if not m:
        raise ValueError(f"Invalid Three.js VERSION.txt format: {version!r}")
    major, minor, patch = int(m.group(1)), int(m.group(2)), int(m.group(3))
    if not (major == 0 and 170 <= minor <= 180):
        raise ValueError(f"Vendored Three.js version {version} is outside required [0.170.0, 0.180.0]")

    module_head = (VENDOR_THREE_DIR / "build" / "three.module.js").read_text(encoding="utf-8")[:4000]
    if "./three.core.js" not in module_head:
        raise AssertionError("three.module.js does not reference local './three.core.js'")

    orbit_head = (VENDOR_THREE_DIR / "examples" / "jsm" / "controls" / "OrbitControls.js").read_text(encoding="utf-8")[:2000]
    if "from 'three'" not in orbit_head and 'from "three"' not in orbit_head:
        raise AssertionError("OrbitControls.js does not import from 'three'")

    # Confirm zero external CDN import statements across all vendored JS files
    cdn_import_re = re.compile(r"""(?:import|export)\s+.*?\bfrom\s+['"]https?://""", re.IGNORECASE)
    for js_file in required_files[:3]:
        content = js_file.read_text(encoding="utf-8")
        if cdn_import_re.search(content):
            raise AssertionError(f"Found external CDN import in {js_file}")

    return {
        "version": version,
        "files": {p.name: p.stat().st_size for p in required_files},
        "offline_verified": True,
    }


def verify_probes_unit() -> None:
    sample_md = (
        "<visual_observation>Roof floats.</visual_observation>\n"
        "<edit_plan>Lower roof.</edit_plan>\n"
        "```javascript\nexport function buildScene(THREE, scene) {}\n```"
    )
    extracted = extract_js_code(sample_md)
    assert "export function buildScene" in extracted, f"extract_js_code failed: {extracted!r}"
    assert normalized_edit_distance("abc", "abc") == 0.0
    assert normalized_edit_distance("abc", "xyz") == 1.0
    assert 0.0 < normalized_edit_distance("export function a() {}", "export function b() { return 1; }") < 1.0

    # Hard gate test: blank image must yield 0.0 even if exec_ok=True
    blank_probe = score_probe_report(
        {
            "exec_ok": True,
            "has_nan": False,
            "mesh_count": 10,
            "triangle_count": 500,
            "pixel_stats": {"rgb_std_4view": 2.0, "foreground_ratio_4view": 0.01},
        }
    )
    assert blank_probe["non_blank_ok"] is False
    assert blank_probe["probe_score"] == 0.0


def _list_user_browser_pids() -> set[int]:
    """Return PIDs of running chrome/chromium/playwright processes owned by current UID."""
    uid = os.getuid()
    pids: set[int] = set()
    try:
        out = subprocess.check_output(
            ["ps", "-u", str(uid), "-o", "pid=,comm=,args="],
            text=True,
            stderr=subprocess.DEVNULL,
        )
    except Exception:
        return pids
    for line in out.splitlines():
        parts = line.strip().split(None, 2)
        if len(parts) < 2:
            continue
        try:
            pid = int(parts[0])
        except ValueError:
            continue
        cmd = (parts[1] + " " + (parts[2] if len(parts) > 2 else "")).lower()
        if any(tok in cmd for tok in ("google-chrome", "chromium", "chrome", "playwright/driver")):
            if "01_setup_sandbox" not in cmd:
                pids.add(pid)
    return pids


def _verify_png(path: Path, expected_size: tuple[int, int]) -> None:
    assert path.is_file() and path.stat().st_size > 100, f"PNG missing or empty: {path}"
    with Image.open(path) as im:
        assert im.size == expected_size, f"Expected {path} size {expected_size}, got {im.size}"


# ---------------------------------------------------------------------------
# Main Smoke Suite
# ---------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(description="Verify offline Three.js sandbox & run smoke tests.")
    parser.add_argument(
        "--inf-timeout",
        type=int,
        default=25,
        help="Timeout in seconds for inf_loop watchdog test (default: 25).",
    )
    args = parser.parse_args()

    print("[1/5] Verifying local Three.js vendor files...")
    vendor_info = verify_three_vendor()
    print(f"  OK: Three.js v{vendor_info['version']} localized with zero external CDN imports.")

    print("[2/5] Running src/probes.py unit checks...")
    verify_probes_unit()
    print("  OK: extract_js_code, normalized_edit_distance, hard gates verified.")

    SMOKE_OUT_DIR.mkdir(parents=True, exist_ok=True)
    summary: dict[str, Any] = {"vendor": vendor_info, "tests": {}}

    # Test 1: Normal grounded interactive cottage
    print("[3/5] Smoke test 1/4: normal (rich grounded interactive cottage)...")
    r_normal = render_scene(
        NORMAL_COTTAGE_JS,
        str(SMOKE_OUT_DIR / "normal"),
        task_id="smoke_normal",
        timeout_s=25,
    )
    print(
        f"  exec_ok={r_normal['exec_ok']} non_blank_ok={r_normal['non_blank_ok']} "
        f"has_nan={r_normal['has_nan']} score={r_normal['probe_score']} "
        f"meshes={r_normal['mesh_count']} tris={r_normal['triangle_count']} "
        f"ui_resp={r_normal['ui_controls_responsive']}/{r_normal['ui_controls_tested']} "
        f"time={r_normal['render_time_s']}s"
    )
    print(f"  breakdown={r_normal['score_breakdown']} framing={r_normal['hero_framing_coverage']}")
    assert r_normal["exec_ok"] is True, f"normal exec_ok failed: {r_normal}"
    assert r_normal["non_blank_ok"] is True, f"normal non_blank_ok failed: {r_normal['pixel_stats']}"
    assert r_normal["has_nan"] is False, f"normal has_nan failed"
    assert r_normal["probe_score"] >= 80.0, f"normal probe_score < 80: {r_normal['probe_score']} ({r_normal['score_breakdown']})"
    assert r_normal["ui_controls_responsive"] >= 2, f"normal ui_controls_responsive < 2: {r_normal['ui_control_mads']}"
    assert len(r_normal["floating_groups"]) == 0, f"Unexpected floating_groups in normal: {r_normal['floating_groups']}"
    assert len(r_normal["sunken_groups"]) == 0, f"Unexpected sunken_groups in normal: {r_normal['sunken_groups']}"
    assert len(r_normal["clipping_pairs"]) == 0, f"Unexpected clipping_pairs in normal: {r_normal['clipping_pairs']}"
    assert len(r_normal["external_requests_blocked"]) == 0, f"Unexpected external requests: {r_normal['external_requests_blocked']}"
    _verify_png(Path(r_normal["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_normal["artifacts"]["clean_hero"]), (768, 768))
    summary["tests"]["normal"] = r_normal

    # Test 2: Defective floating roof + blocked external request
    print("[4/5] Smoke test 2/4: defective_floating (floating roof + external fetch block)...")
    r_float = render_scene(
        DEFECTIVE_FLOATING_JS,
        str(SMOKE_OUT_DIR / "defective_floating"),
        task_id="smoke_defective_floating",
        timeout_s=25,
    )
    print(
        f"  exec_ok={r_float['exec_ok']} floating_groups={r_float['floating_groups']} "
        f"blocked={r_float['external_requests_blocked']} score={r_float['probe_score']} "
        f"time={r_float['render_time_s']}s"
    )
    assert len(r_float["floating_groups"]) >= 1, f"Expected floating_groups >= 1, got: {r_float['floating_groups']}"
    assert len(r_float["external_requests_blocked"]) >= 1, (
        f"Expected external_requests_blocked >= 1, got: {r_float['external_requests_blocked']}"
    )
    assert any("example.com/leak-test.png" in u for u in r_float["external_requests_blocked"]), (
        f"Expected leak-test.png to be blocked: {r_float['external_requests_blocked']}"
    )
    _verify_png(Path(r_float["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_float["artifacts"]["clean_hero"]), (768, 768))
    summary["tests"]["defective_floating"] = r_float

    # Test 3: Defective JS syntax error
    print("[4.5/5] Smoke test 3/4: defective_syntax (JS syntax error + placeholder PNG)...")
    r_syn = render_scene(
        DEFECTIVE_SYNTAX_JS,
        str(SMOKE_OUT_DIR / "defective_syntax"),
        task_id="smoke_defective_syntax",
        timeout_s=25,
    )
    print(
        f"  exec_ok={r_syn['exec_ok']} timed_out={r_syn['timed_out']} "
        f"page_errors={len(r_syn['page_errors'])} score={r_syn['probe_score']} "
        f"time={r_syn['render_time_s']}s"
    )
    assert r_syn["exec_ok"] is False, f"Expected exec_ok=False for syntax error"
    assert r_syn["timed_out"] is False, f"Expected timed_out=False for syntax error"
    assert len(r_syn["page_errors"]) >= 1, f"Expected page_errors >= 1, got: {r_syn['page_errors']}"
    assert r_syn["probe_score"] == 0.0, f"Expected probe_score == 0.0, got: {r_syn['probe_score']}"
    _verify_png(Path(r_syn["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_syn["artifacts"]["clean_hero"]), (768, 768))
    summary["tests"]["defective_syntax"] = r_syn

    # Test 4: Infinite loop SIGKILL watchdog & zero zombie process check
    print(f"[5/5] Smoke test 4/4: inf_loop (while(true){{}}, timeout_s={args.inf_timeout})...")
    pids_before = _list_user_browser_pids()
    t_inf0 = time.monotonic()
    r_inf = render_scene(
        INF_LOOP_JS,
        str(SMOKE_OUT_DIR / "inf_loop"),
        task_id="smoke_inf_loop",
        timeout_s=args.inf_timeout,
    )
    inf_wall = round(time.monotonic() - t_inf0, 3)
    time.sleep(0.5)
    pids_after = _list_user_browser_pids()
    lingering = sorted(pids_after - pids_before)

    print(
        f"  timed_out={r_inf['timed_out']} exec_ok={r_inf['exec_ok']} "
        f"score={r_inf['probe_score']} wall={inf_wall}s lingering_browser_pids={lingering}"
    )
    assert r_inf["timed_out"] is True, f"Expected timed_out=True, got: {r_inf}"
    assert r_inf["exec_ok"] is False, f"Expected exec_ok=False, got: {r_inf}"
    assert r_inf["probe_score"] == 0.0, f"Expected probe_score == 0.0"
    assert inf_wall <= args.inf_timeout + 8.0, f"Watchdog took too long: {inf_wall}s"
    assert len(lingering) == 0, f"Lingering chrome/playwright child processes detected: {lingering}"
    _verify_png(Path(r_inf["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_inf["artifacts"]["clean_hero"]), (768, 768))
    summary["tests"]["inf_loop"] = r_inf
    summary["lingering_browser_pids_after_inf_loop"] = lingering
    summary["all_passed"] = True

    summary_path = SMOKE_OUT_DIR / "smoke_test_summary.json"
    summary_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nALL 4 SANDBOX SMOKE TESTS PASSED! Summary written to {summary_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
