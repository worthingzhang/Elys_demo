export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const M = (c, r = 0.6, mt = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const white = M(0xF2F2F2, 0.45), bronze = M(0x8B5A2B, 0.35, 0.7), glass = M(0x88AACC, 0.15, 0.1), stone = M(0x8A8A8A, 0.9, 0.05), waterMat = new THREE.MeshStandardMaterial({ color: 0x1A2A3A, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.95 });

  scene.background = new THREE.Color(0x1A1F2A);
  scene.add(new THREE.HemisphereLight(0xFFD9A0, 0x2A2A3A, 0.7));
  const sun = new THREE.DirectionalLight(0xFFB060, 1.1);
  sun.position.set(14, 20, 10); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);

  // Grounded podium + water apron
  const podium = new THREE.Group(); podium.userData.isGround = true; scene.add(podium);
  add(new THREE.BoxGeometry(24, 2, 16), stone, 0, 1, 0, podium);
  add(new THREE.BoxGeometry(24, 2, 16), stone, 0, 3, 0, podium);
  add(new THREE.BoxGeometry(24, 0.5, 16), waterMat, 0, 0, 0, scene);
  add(new THREE.BoxGeometry(26, 0.3, 18), M(0x222222, 0.9), 0, -0.15, 0, scene);
  for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.5, 0.5, 1), stone, 0, 0.25 + i * 0.5, -9, podium);

  // Three overlapping sail shells + recessed glass walls
  const shells = [];
  const parabolicShell = (r, h, x, z, rotY) => {
    const shell = new THREE.Group(); shell.position.set(x, h / 2, z); podium.add(shell);
    const ribGeo = new THREE.CylinderGeometry(r, r, h, 12);
    const ribMat = M(0xF2F2F2, 0.35, 0.05);
    for (let i = 0; i < 12; i++) add(ribGeo, ribMat, 0, h / 2, 0, shell);
    const shellGeo = new THREE.CylinderGeometry(r, r, h, 16);
    const shellM = M(0xF2F2F2, 0.35, 0.05);
    const s = add(shellGeo, shellM, 0, h / 2, 0, shell); s.rotation.y = rotY;
    const wall = new THREE.Group(); wall.position.set(0, h * 0.55, 0); shell.add(wall);
    add(new THREE.BoxGeometry(r * 1.1, h * 0.35, r * 1.1), bronze, 0, 0, 0, wall);
    add(new THREE.BoxGeometry(r * 1.05, h * 0.3, r * 1.05), glass, 0, h * 0.32, 0, wall);
    return shell;
  };
  parabolicShell(6, 8, 0, 0, 0.15); parabolicShell(7, 9, 3, 2, 0.1); parabolicShell(8, 10, -3, -2, 0.05);

  // Six brass bollard lights along waterfront edge
  const bollards = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group(); b.position.set(-11 + i * 4, 0.5, 0); scene.add(b);
    add(new THREE.CylinderGeometry(0.12, 0.18, 1.2), M(0xC9A03A, 0.4, 0.5), 0, 0.6, 0, b);
    add(new THREE.SphereGeometry(0.14, 12, 12), M(0xE8C870, 0.3, 0.8), 0, 1.3, 0, b);
    bollards.push(b);
  }

  // Foyer amber uplighting
  const foyer = new THREE.Group(); foyer.position.set(0, 8, 0); podium.add(foyer);
  add(new THREE.SphereGeometry(1.6, 12, 12), M(0xFFA040, 0.2, 0.05), 0, 0, 0, foyer);

  // UI
  ui.addToggle('Foyer Gala Glow', true, (on) => {
    glass.opacity = on ? 0.12 : 0.35;
    glass.emissive.setHex(on ? 0xFFA040 : 0x000000);
    bollards.forEach(b => b.children[1].material.emissive.setHex(on ? 0xFFD9A0 : 0x222222));
  });
  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (v) => {
    const a = v * Math.PI / 180;
    sun.position.set(Math.cos(a) * 18, 20, Math.sin(a) * 18);
  });
  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (v) => {
    glass.opacity = v;
  });

  camera.position.set(22, 14, 26); camera.lookAt(0, 6, 0);
  controls.target.set(0, 6, 0); controls.update();
}