#!/usr/bin/env python3
"""Gate H1 Smoke Test Suite for the Append-Only 3-Layer Incremental Sandbox.

Runs two mandatory end-to-end test suites into `harness_exp/outputs/smoke_tests/`:
  (a) case_a_progressive:
      3-stage Coastal Watchtower build validating:
        - Monotonic mesh growth (stage1 < stage2 < stage3)
        - Surgical alignment fix via `registry.tower.position` without rewriting Stage 1
        - Multi-layer `update(dt, elapsed)` animation hook + >= 2 responsive UI controls
        - Strictly neutral `registry_manifest.json` (zero forbidden defect words)
        - Final Stage 3 `exec_ok=True, non_blank_ok=True, probe_score >= 80, ui_controls_responsive >= 2`
  (b) case_b_rollback:
      Stage 1 valid -> Stage 2 attempt 1 SyntaxError -> Stage 2 retry ReferenceError
      -> Rollback discards Layer 2 -> Stage 3 builds cleanly on intact Stage 1 (`active_layers=[1, 3]`)
      -> Verifies Stage 1 objects preserved + zero lingering browser processes!
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

SANDBOX_LAYERED_DIR = Path(__file__).resolve().parent
HARNESS_EXP_DIR = SANDBOX_LAYERED_DIR.parent
PROJECT_ROOT = HARNESS_EXP_DIR.parent
SMOKE_OUT_DIR = HARNESS_EXP_DIR / "outputs" / "smoke_tests"

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from PIL import Image  # noqa: E402

from harness_exp.sandbox_layered.render_layered import render_layered_scene  # noqa: E402

FORBIDDEN_MANIFEST_TOKENS = (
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

# ---------------------------------------------------------------------------
# Case A: 3-Layer Progressive Coastal Watchtower
# ---------------------------------------------------------------------------
CASE_A_LAYER1_JS = r"""
export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x8bc6e8);

  const hemi = new THREE.HemisphereLight(0xe4f5ff, 0x3c5938, 0.95);
  scene.add(hemi);
  registry.hemiLight = hemi;

  const sun = new THREE.DirectionalLight(0xfff4dc, 1.75);
  sun.position.set(12, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 50;
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14;
  sun.shadow.camera.bottom = -14;
  scene.add(sun);
  registry.sunLight = sun;

  // Coastal meadow ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 48),
    new THREE.MeshStandardMaterial({ color: 0x568049, roughness: 0.92 })
  );
  ground.name = 'ground_coast';
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  scene.add(ground);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x828991, roughness: 0.88 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x5c636b, roughness: 0.9 });

  // Stone foundation plinth (y: 0.0 -> 0.9)
  const baseGroup = new THREE.Group();
  baseGroup.name = 'watchtower_base';
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.6, 0.7, 8), darkStoneMat);
  plinth.position.y = 0.35;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  baseGroup.add(plinth);

  const upperStep = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.05, 0.25, 8), stoneMat);
  upperStep.position.y = 0.825;
  upperStep.castShadow = true;
  upperStep.receiveShadow = true;
  baseGroup.add(upperStep);
  scene.add(baseGroup);
  registry.base = baseGroup;

  // Cylindrical stone tower shaft (deliberately offset at x=1.25, z=0.4 for Stage 2 alignment demo)
  const towerGroup = new THREE.Group();
  towerGroup.name = 'watchtower_shaft';
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.55, 4.15, 16), stoneMat);
  shaft.position.y = 0.95 + 2.075;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  towerGroup.add(shaft);

  for (const ringY of [2.1, 3.6, 4.95]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.09, 8, 20), darkStoneMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ringY;
    ring.castShadow = true;
    towerGroup.add(ring);
  }

  // Deliberate initial misalignment that Stage 2 will fix cleanly via registry.tower.position
  towerGroup.position.set(1.25, 0.0, 0.4);
  scene.add(towerGroup);
  registry.tower = towerGroup;

  camera.position.set(10.5, 7.2, 11.5);
  controls.target.set(0.0, 2.6, 0.0);
  controls.update();
}
"""

CASE_A_LAYER2_JS = r"""
export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Surgical adjustment of Stage 1 tower via registry (WITHOUT rewriting Layer 1!)
  if (registry.tower) {
    registry.tower.position.set(0.0, 0.0, 0.0);
  }

  const timberMat = new THREE.MeshStandardMaterial({ color: 0x5c3b23, roughness: 0.84 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe9dbc6, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xa63c2d, roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7b8188, roughness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9bd3ec,
    emissive: 0xffb347,
    emissiveIntensity: 0.2,
    roughness: 0.2,
    metalness: 0.15,
  });
  registry.windowGlassMat = glassMat;

  // Watch Gallery & Conical Roof perched cleanly on top of tower shaft (y = 5.1 -> 7.65)
  const galleryGroup = new THREE.Group();
  galleryGroup.name = 'watchtower_gallery';

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.72, 1.48, 0.26, 12), timberMat);
  deck.position.y = 5.18;
  deck.castShadow = true;
  deck.receiveShadow = true;
  galleryGroup.add(deck);

  // Parapet railing posts around watch deck
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.1), timberMat);
    post.position.set(Math.cos(ang) * 1.55, 5.56, Math.sin(ang) * 1.55);
    post.castShadow = true;
    galleryGroup.add(post);
  }

  const cabinCore = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 1.15, 12), glassMat);
  cabinCore.position.y = 5.88;
  cabinCore.castShadow = true;
  galleryGroup.add(cabinCore);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.85, 1.25, 12), roofMat);
  roof.position.y = 7.05;
  roof.castShadow = true;
  roof.receiveShadow = true;
  galleryGroup.add(roof);

  scene.add(galleryGroup);
  registry.gallery = galleryGroup;

  // Keeper's Supply Shed (grounded cleanly at y = 0, well separated from tower base)
  const shedGroup = new THREE.Group();
  shedGroup.name = 'keeper_shed';
  shedGroup.position.set(-4.6, 0.0, 0.6);

  const shedPad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 2.2), stoneMat);
  shedPad.position.y = 0.14;
  shedPad.castShadow = true;
  shedPad.receiveShadow = true;
  shedGroup.add(shedPad);

  const shedWalls = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.65, 1.95), wallMat);
  shedWalls.position.y = 0.28 + 0.825;
  shedWalls.castShadow = true;
  shedWalls.receiveShadow = true;
  shedGroup.add(shedWalls);

  const shedRoof = new THREE.Mesh(new THREE.ConeGeometry(1.95, 1.05, 4), roofMat);
  shedRoof.rotation.y = Math.PI / 4;
  shedRoof.scale.set(1.06, 1.0, 0.9);
  shedRoof.position.y = 1.93 + 0.525;
  shedRoof.castShadow = true;
  shedGroup.add(shedRoof);

  const shedDoor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.2, 0.08), timberMat);
  shedDoor.position.set(0.0, 0.88, 0.99);
  shedGroup.add(shedDoor);

  const shedWin = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.08), glassMat);
  shedWin.position.set(1.19, 1.2, 0.0);
  shedWin.rotation.y = Math.PI / 2;
  shedGroup.add(shedWin);

  scene.add(shedGroup);
  registry.shed = shedGroup;

  // Reframe camera slightly to fit the taller watchtower + keeper shed cleanly
  camera.position.set(13.8, 8.8, 15.2);
  controls.target.set(-0.7, 3.2, 0.2);
  controls.update();
}
"""

CASE_A_LAYER3_JS = r"""
export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const timberMat = new THREE.MeshStandardMaterial({ color: 0x523620, roughness: 0.86 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2b694d, roughness: 0.84 });

  // Rotating Beacon Assembly mounted at watch gallery level
  const beaconGroup = new THREE.Group();
  beaconGroup.name = 'beacon_rotor';
  beaconGroup.position.set(0.0, 5.9, 0.0);

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffc83d,
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  const coreBulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), coreMat);
  beaconGroup.add(coreBulb);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe27a,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const beamLeft = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.2, 14, 1, true), beamMat);
  beamLeft.rotation.z = -Math.PI / 2;
  beamLeft.position.x = 2.3;
  beaconGroup.add(beamLeft);

  const beamRight = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.2, 14, 1, true), beamMat);
  beamRight.rotation.z = Math.PI / 2;
  beamRight.position.x = -2.3;
  beaconGroup.add(beamRight);

  const beaconLight = new THREE.PointLight(0xffcb5c, 2.2, 18);
  beaconGroup.add(beaconLight);
  // Mount beacon cleanly inside Layer 2's watch gallery via registry
  (registry.gallery || scene).add(beaconGroup);
  registry.beacon = beaconGroup;

  // Coastal Pine Tree (grounded at y = 0, well separated on the right)
  const pineGroup = new THREE.Group();
  pineGroup.name = 'coastal_pine';
  pineGroup.position.set(4.5, 0.0, -1.5);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.3, 10), timberMat);
  trunk.position.y = 0.65;
  trunk.castShadow = true;
  pineGroup.add(trunk);
  for (const [r, h, cy] of [[1.25, 1.65, 1.85], [0.95, 1.45, 2.8], [0.62, 1.15, 3.65]]) {
    const tier = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), foliageMat);
    tier.position.y = cy;
    tier.castShadow = true;
    tier.receiveShadow = true;
    pineGroup.add(tier);
  }
  scene.add(pineGroup);
  registry.pine = pineGroup;

  // Coastal Mooring Bollards (grounded at y = 0, front-right)
  const dockPosts = new THREE.Group();
  dockPosts.name = 'dock_bollards';
  dockPosts.position.set(3.4, 0.0, 3.2);
  for (const dx of [-0.7, 0.7]) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 1.05, 10), timberMat);
    bollard.position.set(dx, 0.525, 0);
    bollard.castShadow = true;
    dockPosts.add(bollard);
  }
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 8), timberMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.78, 0);
  dockPosts.add(crossbar);
  scene.add(dockPosts);
  registry.dock_posts = dockPosts;

  // Interactive UI Controls (3 verified controls)
  let spinSpeed = 1.6;

  ui.addToggle('Night Watch Mode', false, (isNight) => {
    if (isNight) {
      scene.background.setHex(0x0b1428);
      if (registry.sunLight) {
        registry.sunLight.intensity = 0.22;
        registry.sunLight.color.setHex(0x6b8cff);
      }
      if (registry.hemiLight) registry.hemiLight.intensity = 0.28;
      if (registry.windowGlassMat) registry.windowGlassMat.emissiveIntensity = 2.1;
      coreMat.emissiveIntensity = 3.2;
      beamMat.opacity = 0.58;
      beaconLight.intensity = 5.5;
    } else {
      scene.background.setHex(0x8bc6e8);
      if (registry.sunLight) {
        registry.sunLight.intensity = 1.75;
        registry.sunLight.color.setHex(0xfff4dc);
      }
      if (registry.hemiLight) registry.hemiLight.intensity = 0.95;
      if (registry.windowGlassMat) registry.windowGlassMat.emissiveIntensity = 0.2;
      coreMat.emissiveIntensity = 1.6;
      beamMat.opacity = 0.34;
      beaconLight.intensity = 2.2;
    }
  });

  ui.addSlider('Beacon Beam Scale', 0.4, 2.2, 1.0, 0.1, (val) => {
    beamLeft.scale.set(val, val, val);
    beamRight.scale.set(val, val, val);
    beamLeft.position.x = 0.3 + 2.0 * val;
    beamRight.position.x = -(0.3 + 2.0 * val);
    beamMat.opacity = Math.min(0.85, 0.22 + val * 0.22);
  });

  ui.addSlider('Beacon Spin Speed', 0.0, 6.0, 1.6, 0.2, (spd) => {
    spinSpeed = spd;
  });

  return {
    update(dt, elapsed) {
      beaconGroup.rotation.y += dt * spinSpeed;
      coreBulb.scale.setScalar(1.0 + Math.sin(elapsed * 3.0) * 0.05);
    },
  };
}
"""

# ---------------------------------------------------------------------------
# Case B: Stage 2 Syntax Error -> Retry Runtime Error -> Rollback -> Stage 3
# ---------------------------------------------------------------------------
CASE_B_LAYER1_JS = r"""
export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0xc9dff0);

  const hemi = new THREE.HemisphereLight(0xf2f8ff, 0x4d5642, 0.95);
  scene.add(hemi);
  registry.hemiLight = hemi;

  const sun = new THREE.DirectionalLight(0xfff6e5, 1.65);
  sun.position.set(10, 15, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  registry.sunLight = sun;

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ color: 0x6f8c5b, roughness: 0.92 })
  );
  ground.name = 'ground_plaza';
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd5c7ad, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8e8679, roughness: 0.88 });

  const baseGroup = new THREE.Group();
  baseGroup.name = 'monument_base';
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 4.4), trimMat);
  step1.position.y = 0.175;
  step1.castShadow = true;
  step1.receiveShadow = true;
  baseGroup.add(step1);

  const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 3.2), stoneMat);
  step2.position.y = 0.525;
  step2.castShadow = true;
  step2.receiveShadow = true;
  baseGroup.add(step2);
  scene.add(baseGroup);
  registry.base = baseGroup;

  const obeliskGroup = new THREE.Group();
  obeliskGroup.name = 'central_obelisk';
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.92, 4.2, 4), stoneMat);
  shaft.rotation.y = Math.PI / 4;
  shaft.position.y = 0.7 + 2.1;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  obeliskGroup.add(shaft);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.75, 4), trimMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = 4.9 + 0.375;
  cap.castShadow = true;
  obeliskGroup.add(cap);
  scene.add(obeliskGroup);
  registry.obelisk = obeliskGroup;

  camera.position.set(10.5, 6.8, 11.2);
  controls.target.set(0.0, 2.7, 0.0);
  controls.update();
}
"""

CASE_B_LAYER2_SYNTAX_ERR_JS = r"""
export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Intentional JavaScript SyntaxError for Attempt 1
  const brokenGeometry = (((;
  scene.add(brokenGeometry);
}
"""

CASE_B_LAYER2_RUNTIME_ERR_JS = r"""
export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Intentional Runtime ReferenceError for Retry Attempt 2
  nonexistentMonumentWing.position.set(3, 0, 0);
}
"""

CASE_B_LAYER3_AFTER_ROLLBACK_JS = r"""
export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c766d, roughness: 0.88 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x56d8ff,
    emissive: 0x1ea8ff,
    emissiveIntensity: 1.1,
    roughness: 0.15,
    metalness: 0.25,
  });

  // Rotating crystal crown seated atop intact Stage 1 obelisk (y = 5.65)
  const crystalGroup = new THREE.Group();
  crystalGroup.name = 'crystal_crown';
  crystalGroup.position.set(0.0, 5.75, 0.0);

  const octa = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystalMat);
  octa.position.y = 0.45;
  octa.castShadow = true;
  crystalGroup.add(octa);

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.06, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0xf4c44e, metalness: 0.7, roughness: 0.25 })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.45;
  crystalGroup.add(halo);

  const crownLight = new THREE.PointLight(0x4dd2ff, 2.0, 14);
  crownLight.position.y = 0.5;
  crystalGroup.add(crownLight);
  scene.add(crystalGroup);
  registry.crystal = crystalGroup;

  // Flanking stone garden lanterns grounded cleanly at y = 0
  const lampGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffebb0,
    emissive: 0xffb733,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  function makeLantern(name, x, z) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, 0, z);
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.65), stoneMat);
    pedestal.position.y = 0.175;
    pedestal.castShadow = true;
    g.add(pedestal);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.35, 8), stoneMat);
    pillar.position.y = 0.35 + 0.675;
    pillar.castShadow = true;
    g.add(pillar);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.42), lampGlassMat);
    bulb.position.y = 1.93;
    g.add(bulb);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.32, 4), stoneMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.32;
    g.add(roof);
    return g;
  }

  const leftL = makeLantern('lantern_left', -3.4, 2.2);
  const rightL = makeLantern('lantern_right', 3.4, 2.2);
  scene.add(leftL, rightL);
  registry.lantern_left = leftL;
  registry.lantern_right = rightL;

  // 2 Working UI Controls
  ui.addToggle('Twilight Illumination', false, (night) => {
    if (night) {
      scene.background.setHex(0x0c1426);
      if (registry.sunLight) registry.sunLight.intensity = 0.25;
      if (registry.hemiLight) registry.hemiLight.intensity = 0.3;
      crystalMat.emissiveIntensity = 2.6;
      lampGlassMat.emissiveIntensity = 2.4;
      crownLight.intensity = 5.0;
    } else {
      scene.background.setHex(0xc9dff0);
      if (registry.sunLight) registry.sunLight.intensity = 1.65;
      if (registry.hemiLight) registry.hemiLight.intensity = 0.95;
      crystalMat.emissiveIntensity = 1.1;
      lampGlassMat.emissiveIntensity = 0.9;
      crownLight.intensity = 2.0;
    }
  });

  ui.addSlider('Crown Scale', 0.6, 2.2, 1.0, 0.1, (s) => {
    crystalGroup.scale.setScalar(s);
  });

  return {
    update(dt, elapsed) {
      octa.rotation.y += dt * 1.4;
      halo.rotation.z = Math.sin(elapsed * 2.0) * 0.25;
    },
  };
}
"""


# ---------------------------------------------------------------------------
# Audit Helpers
# ---------------------------------------------------------------------------
def _assert_neutral_manifest(manifest: dict[str, Any], label: str) -> None:
    expected_keys = {"active_layers", "camera", "scene_bbox", "registry_objects", "ui_controls_registered"}
    actual_keys = set(manifest.keys())
    assert actual_keys == expected_keys, f"[{label}] Unexpected manifest keys: {actual_keys} != {expected_keys}"

    serialized = json.dumps(manifest, ensure_ascii=False).lower()
    for tok in FORBIDDEN_MANIFEST_TOKENS:
        assert tok not in serialized, f"[{label}] GATE H2 VIOLATION: forbidden token {tok!r} found in registry_manifest.json!"


def _verify_png(path: Path, expected_size: tuple[int, int]) -> None:
    assert path.is_file() and path.stat().st_size > 100, f"PNG missing or empty: {path}"
    with Image.open(path) as im:
        assert im.size == expected_size, f"Expected {path} size {expected_size}, got {im.size}"


def _find_registry_obj(manifest: dict[str, Any], key: str) -> dict[str, Any] | None:
    for item in manifest.get("registry_objects") or []:
        if item.get("key") == key:
            return item
    return None


def _list_user_browser_pids() -> set[int]:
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
            if "smoke_test_layered" not in cmd:
                pids.add(pid)
    return pids


# ---------------------------------------------------------------------------
# Main Gate H1 Smoke Runner
# ---------------------------------------------------------------------------
def main() -> int:
    SMOKE_OUT_DIR.mkdir(parents=True, exist_ok=True)
    pids_before = _list_user_browser_pids()

    summary: dict[str, Any] = {
        "gate": "H1",
        "case_a_progressive": {},
        "case_b_rollback": {},
    }

    # =========================================================================
    # CASE A: 3-Layer Progressive Coastal Watchtower
    # =========================================================================
    print("[Case A] 3-Layer Progressive Coastal Watchtower...")
    case_a_dir = SMOKE_OUT_DIR / "case_a_progressive"

    r_a1 = render_layered_scene(
        {1: CASE_A_LAYER1_JS},
        str(case_a_dir / "stage1"),
        task_id="case_a_stage1",
        timeout_s=25,
    )
    print(
        f"  stage1: exec_ok={r_a1['exec_ok']} non_blank={r_a1['non_blank_ok']} "
        f"meshes={r_a1['probe_report']['mesh_count']} score={r_a1['probe_score']} "
        f"time={r_a1['render_time_s']}s"
    )
    assert r_a1["exec_ok"] is True
    assert r_a1["non_blank_ok"] is True
    assert r_a1["has_nan"] is False
    assert r_a1["active_layers"] == [1]
    assert r_a1["layer_results"][1]["ok"] is True
    assert len(r_a1["external_requests_blocked"]) == 0
    _assert_neutral_manifest(r_a1["registry_manifest"], "case_a_stage1")
    _verify_png(Path(r_a1["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_a1["artifacts"]["clean_hero"]), (768, 768))

    tower_s1 = _find_registry_obj(r_a1["registry_manifest"], "tower")
    assert tower_s1 is not None, "registry.tower missing in stage1 manifest"
    assert tower_s1["position"] == [1.25, 0.0, 0.4], f"Unexpected stage1 tower pos: {tower_s1['position']}"

    r_a2 = render_layered_scene(
        {1: CASE_A_LAYER1_JS, 2: CASE_A_LAYER2_JS},
        str(case_a_dir / "stage2"),
        task_id="case_a_stage2",
        timeout_s=25,
    )
    print(
        f"  stage2: exec_ok={r_a2['exec_ok']} non_blank={r_a2['non_blank_ok']} "
        f"meshes={r_a2['probe_report']['mesh_count']} score={r_a2['probe_score']} "
        f"time={r_a2['render_time_s']}s"
    )
    assert r_a2["exec_ok"] is True
    assert r_a2["non_blank_ok"] is True
    assert r_a2["has_nan"] is False
    assert r_a2["active_layers"] == [1, 2]
    assert r_a2["layer_results"][1]["ok"] is True and r_a2["layer_results"][2]["ok"] is True
    assert len(r_a2["external_requests_blocked"]) == 0
    _assert_neutral_manifest(r_a2["registry_manifest"], "case_a_stage2")
    _verify_png(Path(r_a2["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_a2["artifacts"]["clean_hero"]), (768, 768))

    tower_s2 = _find_registry_obj(r_a2["registry_manifest"], "tower")
    assert tower_s2 is not None, "registry.tower missing in stage2 manifest"
    assert tower_s2["position"] == [0.0, 0.0, 0.0], (
        f"Stage 2 surgical adjustment failed: expected [0.0, 0.0, 0.0], got {tower_s2['position']}"
    )
    assert _find_registry_obj(r_a2["registry_manifest"], "gallery") is not None
    assert _find_registry_obj(r_a2["registry_manifest"], "shed") is not None

    r_a3 = render_layered_scene(
        {1: CASE_A_LAYER1_JS, 2: CASE_A_LAYER2_JS, 3: CASE_A_LAYER3_JS},
        str(case_a_dir / "stage3"),
        task_id="case_a_stage3",
        timeout_s=25,
    )
    pr_a3 = r_a3["probe_report"]
    print(
        f"  stage3: exec_ok={r_a3['exec_ok']} non_blank={r_a3['non_blank_ok']} "
        f"meshes={pr_a3['mesh_count']} tris={pr_a3['triangle_count']} score={r_a3['probe_score']} "
        f"ui_resp={pr_a3['ui_controls_responsive']}/{pr_a3['ui_controls_tested']} "
        f"time={r_a3['render_time_s']}s"
    )
    print(f"    breakdown={pr_a3['score_breakdown']} framing={pr_a3['hero_framing_coverage']}")
    print(f"    ui_mads={pr_a3['ui_control_mads']}")

    assert r_a3["exec_ok"] is True
    assert r_a3["non_blank_ok"] is True
    assert r_a3["has_nan"] is False
    assert r_a3["active_layers"] == [1, 2, 3]
    assert all(r_a3["layer_results"][k]["ok"] for k in (1, 2, 3))
    assert len(r_a3["external_requests_blocked"]) == 0
    _assert_neutral_manifest(r_a3["registry_manifest"], "case_a_stage3")
    _verify_png(Path(r_a3["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_a3["artifacts"]["clean_hero"]), (768, 768))

    m1 = r_a1["probe_report"]["mesh_count"]
    m2 = r_a2["probe_report"]["mesh_count"]
    m3 = pr_a3["mesh_count"]
    assert m1 < m2 < m3, f"Expected monotonic mesh growth (stage1 < stage2 < stage3), got {m1}, {m2}, {m3}"
    assert r_a3["probe_score"] >= 80.0, f"Stage 3 probe_score < 80: {r_a3['probe_score']} ({pr_a3['score_breakdown']})"
    assert pr_a3["ui_controls_responsive"] >= 2, f"Stage 3 ui_controls_responsive < 2: {pr_a3['ui_control_mads']}"
    assert len(pr_a3["floating_groups"]) == 0, f"Unexpected floating_groups: {pr_a3['floating_groups']}"
    assert len(pr_a3["sunken_groups"]) == 0, f"Unexpected sunken_groups: {pr_a3['sunken_groups']}"
    assert len(pr_a3["clipping_pairs"]) == 0, f"Unexpected clipping_pairs: {pr_a3['clipping_pairs']}"

    summary["case_a_progressive"] = {
        "mesh_progression": [m1, m2, m3],
        "tower_position_stage1": tower_s1["position"],
        "tower_position_stage2": tower_s2["position"],
        "stage1": r_a1,
        "stage2": r_a2,
        "stage3": r_a3,
    }

    # =========================================================================
    # CASE B: Stage 2 SyntaxError -> Retry ReferenceError -> Rollback -> Stage 3
    # =========================================================================
    print("\n[Case B] Stage 2 Failure -> Retry -> Rollback -> Stage 3 Recovery...")
    case_b_dir = SMOKE_OUT_DIR / "case_b_rollback"

    r_b1 = render_layered_scene(
        {1: CASE_B_LAYER1_JS},
        str(case_b_dir / "stage1"),
        task_id="case_b_stage1",
        timeout_s=25,
    )
    print(
        f"  stage1: exec_ok={r_b1['exec_ok']} non_blank={r_b1['non_blank_ok']} "
        f"meshes={r_b1['probe_report']['mesh_count']} score={r_b1['probe_score']}"
    )
    assert r_b1["exec_ok"] is True
    assert r_b1["non_blank_ok"] is True
    assert r_b1["active_layers"] == [1]
    assert r_b1["layer_results"][1]["ok"] is True
    _assert_neutral_manifest(r_b1["registry_manifest"], "case_b_stage1")

    r_b2_try1 = render_layered_scene(
        {1: CASE_B_LAYER1_JS, 2: CASE_B_LAYER2_SYNTAX_ERR_JS},
        str(case_b_dir / "stage2_attempt1"),
        task_id="case_b_stage2_try1",
        timeout_s=25,
    )
    print(
        f"  stage2_attempt1 (SyntaxError): exec_ok={r_b2_try1['exec_ok']} "
        f"layer_results={r_b2_try1['layer_results']}"
    )
    assert r_b2_try1["exec_ok"] is False
    assert r_b2_try1["layer_results"][1]["ok"] is True
    assert r_b2_try1["layer_results"][2]["ok"] is False
    assert r_b2_try1["layer_results"][2]["error"], "Expected error message on layer 2 syntax error"
    _assert_neutral_manifest(r_b2_try1["registry_manifest"], "case_b_stage2_try1")
    _verify_png(Path(r_b2_try1["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_b2_try1["artifacts"]["clean_hero"]), (768, 768))

    r_b2_try2 = render_layered_scene(
        {1: CASE_B_LAYER1_JS, 2: CASE_B_LAYER2_RUNTIME_ERR_JS},
        str(case_b_dir / "stage2_attempt2_retry"),
        task_id="case_b_stage2_try2",
        timeout_s=25,
    )
    print(
        f"  stage2_attempt2 (ReferenceError): exec_ok={r_b2_try2['exec_ok']} "
        f"layer_results={r_b2_try2['layer_results']}"
    )
    assert r_b2_try2["exec_ok"] is False
    assert r_b2_try2["layer_results"][1]["ok"] is True
    assert r_b2_try2["layer_results"][2]["ok"] is False
    err2 = str(r_b2_try2["layer_results"][2]["error"] or "")
    assert ("nonexistentMonumentWing" in err2) or ("ReferenceError" in err2), f"Unexpected retry error: {err2}"
    _assert_neutral_manifest(r_b2_try2["registry_manifest"], "case_b_stage2_try2")
    _verify_png(Path(r_b2_try2["artifacts"]["diag_4view"]), (1024, 1024))

    # Rollback discards Layer 2 -> Stage 3 builds cleanly on intact Layer 1 (`active_layers=[1, 3]`)
    r_b3 = render_layered_scene(
        {1: CASE_B_LAYER1_JS, 3: CASE_B_LAYER3_AFTER_ROLLBACK_JS},
        str(case_b_dir / "stage3_after_rollback"),
        task_id="case_b_stage3_after_rollback",
        timeout_s=25,
    )
    pr_b3 = r_b3["probe_report"]
    print(
        f"  stage3_after_rollback: exec_ok={r_b3['exec_ok']} non_blank={r_b3['non_blank_ok']} "
        f"active_layers={r_b3['active_layers']} meshes={pr_b3['mesh_count']} "
        f"score={r_b3['probe_score']} ui_resp={pr_b3['ui_controls_responsive']}/{pr_b3['ui_controls_tested']}"
    )
    assert r_b3["exec_ok"] is True
    assert r_b3["non_blank_ok"] is True
    assert r_b3["has_nan"] is False
    assert r_b3["active_layers"] == [1, 3]
    assert r_b3["layer_results"][1]["ok"] is True
    assert r_b3["layer_results"][3]["ok"] is True
    assert 2 not in r_b3["layer_results"]
    assert r_b3["registry_manifest"]["active_layers"] == [1, 3]
    assert _find_registry_obj(r_b3["registry_manifest"], "base") is not None
    assert _find_registry_obj(r_b3["registry_manifest"], "obelisk") is not None
    assert _find_registry_obj(r_b3["registry_manifest"], "crystal") is not None
    assert pr_b3["mesh_count"] > r_b1["probe_report"]["mesh_count"]
    assert pr_b3["ui_controls_responsive"] >= 2
    assert len(r_b3["external_requests_blocked"]) == 0
    _assert_neutral_manifest(r_b3["registry_manifest"], "case_b_stage3_after_rollback")
    _verify_png(Path(r_b3["artifacts"]["diag_4view"]), (1024, 1024))
    _verify_png(Path(r_b3["artifacts"]["clean_hero"]), (768, 768))

    time.sleep(0.4)
    pids_after = _list_user_browser_pids()
    lingering = sorted(pids_after - pids_before)
    assert len(lingering) == 0, f"Lingering chrome/playwright processes detected: {lingering}"

    summary["case_b_rollback"] = {
        "stage1": r_b1,
        "stage2_attempt1": r_b2_try1,
        "stage2_attempt2_retry": r_b2_try2,
        "stage3_after_rollback": r_b3,
    }
    summary["lingering_browser_pids"] = lingering
    summary["all_passed"] = True

    summary_path = SMOKE_OUT_DIR / "smoke_layered_summary.json"
    summary_path.write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nALL GATE H1 SMOKE TESTS PASSED! (0 lingering browser PIDs)")
    print(f"Summary written to: {summary_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
