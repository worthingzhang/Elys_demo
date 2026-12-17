export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const M = (c, r = 0.6, mt = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });

  scene.background = new THREE.Color(0x1a1f2e);
  scene.fog = new THREE.Fog(0x1a1f2e, 40, 120);

  // Ground: stepped granite podium + water apron
  const podium = new THREE.Group(); podium.userData.isGround = true;
  const granite = M(0x8a8a80, 0.95, 0.05);
  add(new THREE.BoxGeometry(22, 2, 14), granite, 0, 1, 0, podium);
  add(new THREE.BoxGeometry(22, 2, 14), granite, 0, 3, 0, podium);
  add(new THREE.BoxGeometry(22, 0.5, 14), M(0x3a3f4a, 0.9, 0.05), 0, 0.25, 0, podium);
  const water = add(new THREE.BoxGeometry(24, 0.3, 24), M(0x0a1018, 0.1, 0.9), 0, -0.15, 0, scene);
  water.userData.isGround = true;
  water.material.transparent = true; water.material.opacity = 0.9;

  // Staircase to y=0
  const stair = new THREE.Group();
  const stepMat = M(0x555a66, 0.9, 0.05);
  for (let i = 0; i < 8; i++) {
    const s = add(new THREE.BoxGeometry(1.6, 0.15, 1.6), stepMat, 0, -0.75 - i * 0.15, 0, stair);
    s.position.y = -0.75 - i * 0.15;
  }
  stair.position.set(0, 3.5, 0); podium.add(stair);

  // Three overlapping ribbed sail shells
  const shells = [];
  const shellMat = M(0xf2f4f6, 0.4, 0.1);
  const bronze = M(0x8b5a2b, 0.3, 0.9);
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.35 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8c1a, emissiveIntensity: 1.2 });

  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(); g.position.set(0, 4.5, -5 + i * 2.2); podium.add(g);
    const ribGeo = new THREE.TorusGeometry(3.2 + i * 0.9, 0.12, 8, 32);
    for (let k = 0; k < 32; k++) {
      const a = k / 32 * Math.PI * 2;
      const rib = add(ribGeo, shellMat, Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2, g);
      rib.rotation.x = Math.PI / 2;
    }
    const shell = add(new THREE.CylinderGeometry(3.2 + i * 0.9, 3.2 + i * 0.9, 4.2, 32), shellMat, 0, 2.1, 0, g);
    shell.rotation.x = Math.PI / 2;
    shells.push(g);
  }

  // Recessed bronze glass curtain walls inside each shell mouth
  const wallGeo = new THREE.BoxGeometry(5.5, 2.6, 0.35);
  for (let i = 0; i < 3; i++) {
    const g = shells[i];
    const w = add(wallGeo, bronze, 0, 1.3, -2.6 + i * 2.2, g);
    w.rotation.x = Math.PI / 2;
    const gw = add(wallGeo, glass, 0, 1.3, -2.6 + i * 2.2, g);
    gw.rotation.x = Math.PI / 2;
  }

  // Foyer amber glow inside each shell
  const foys = [];
  for (let i = 0; i < 3; i++) {
    const f = add(new THREE.SphereGeometry(1.1, 16, 12), amber, 0, 2.6, -2.6 + i * 2.2, shells[i]);
    f.visible = false; foys.push(f);
  }

  // Six brass bollard lights along waterfront edge
  const bollardMat = M(0xc9a020, 0.3, 0.9);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb040, emissiveIntensity: 1.5 });
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Group(); b.position.set(-9 + i * 3.5, 0.55, 0); podium.add(b);
    add(new THREE.CylinderGeometry(0.12, 0.18, 1.1, 8), bollardMat, 0, 0.55, 0, b);
    add(new THREE.SphereGeometry(0.14, 8, 8), bulbMat, 0, 1.6, 0, b);
  }

  // Lights
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x2a3040, 0.7));
  const sun = new THREE.DirectionalLight(0xffb060, 1.1);
  sun.position.set(14, 20, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -20; sun.shadow.camera.right = 20;
  sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20; scene.add(sun);

  // UI
  ui.addToggle('Foyer Gala Glow', true, (v) => {
    foys.forEach((f) => { f.visible = v; });
    glass.opacity = v ? 0.15 : 0.35;
  });
  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (v) => {
    const a = v * Math.PI / 180;
    sun.position.set(Math.cos(a) * 22, 18, Math.sin(a) * 22);
  });
  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (v) => {
    glass.opacity = v;
  });

  camera.position.set(24, 16, 28); camera.lookAt(0, 4, 0);
  controls.target.set(0, 4, 0); controls.update();
}