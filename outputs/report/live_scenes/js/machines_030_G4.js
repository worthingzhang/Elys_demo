export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const wood = new THREE.MeshStandardMaterial({ color: 0x6B4423, roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2B2B2B, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });
  const indigo = new THREE.MeshStandardMaterial({ color: 0x1E2A5A, roughness: 0.6 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xF2E8D0, roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xC9A023, metalness: 0.9, roughness: 0.35 });
  const crimson = new THREE.MeshStandardMaterial({ color: 0xB0171F, roughness: 0.5 });

  scene.background = new THREE.Color(0xE8E2D4);
  scene.add(new THREE.HemisphereLight(0xFFF0D8, 0x3A3A3A, 0.9));
  const key = new THREE.DirectionalLight(0xFFF2D8, 1.6);
  key.position.set(6, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005;
  scene.add(key);

  const floor = add(new THREE.BoxGeometry(14, 0.2, 14), new THREE.MeshStandardMaterial({ color: 0x8B6B4A, roughness: 1 }), 0, -0.1, 0, scene);
  floor.userData.isGround = true;

  const loom = new THREE.Group(); loom.userData.isGround = true; scene.add(loom);
  const W = 2.6, D = 1.6, H = 2.2;
  add(new THREE.BoxGeometry(W, 0.15, D), dark, 0, H + 0.07, 0, loom);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.12, H, 0.12), wood, sx * (W / 2 - 0.12), H / 2, sz * (D / 2 - 0.12), loom);
  add(new THREE.BoxGeometry(W, 0.12, 0.12), wood, 0, H + 0.06, -D / 2 + 0.06, loom);
  add(new THREE.BoxGeometry(W, 0.12, 0.12), wood, 0, H + 0.06, D / 2 - 0.06, loom);
  add(new THREE.BoxGeometry(0.12, H, 0.12), wood, -W / 2 + 0.06, H / 2, 0, loom);
  add(new THREE.BoxGeometry(0.12, H, 0.12), wood, W / 2 - 0.06, H / 2, 0, loom);
  add(new THREE.BoxGeometry(W, 0.12, 0.12), iron, 0, H + 0.06, 0, loom);
  add(new THREE.BoxGeometry(0.12, 0.12, D), iron, -W / 2 + 0.06, H + 0.06, 0, loom);
  add(new THREE.BoxGeometry(0.12, 0.12, D), iron, W / 2 - 0.06, H + 0.06, 0, loom);

  const castle = new THREE.Group(); castle.position.set(0, H + 0.35, 0); loom.add(castle);
  add(new THREE.BoxGeometry(0.5, 0.5, 0.5), iron, 0, 0, 0, castle);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06, 0.5, 0.5), iron, sx * 0.22, 0, 0, castle);
  add(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), iron, 0, 0.55, 0, castle);

  const rollers = new THREE.Group(); rollers.position.set(0, H + 0.15, 0); loom.add(rollers);
  add(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 20), indigo, -0.35, 0.8, 0, rollers);
  add(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 20), cream, 0.35, 0.8, 0, rollers);
  add(new THREE.BoxGeometry(0.06, 0.06, 1.7), iron, -0.35, 0.9, 0, rollers);
  add(new THREE.BoxGeometry(0.06, 0.06, 1.7), iron, 0.35, 0.9, 0, rollers);

  const shed = new THREE.Group(); shed.position.set(0, H + 0.15, 0); loom.add(shed);
  const frameL = add(new THREE.BoxGeometry(0.08, 0.5, 0.08), iron, -0.35, 0.25, 0, shed);
  const frameR = add(new THREE.BoxGeometry(0.08, 0.5, 0.08), iron, 0.35, 0.25, 0, shed);
  const cordL = add(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 8), dark, -0.35, 0.8, 0, shed);
  const cordR = add(new THREE.CylinderGeometry(0.012, 0.012, 1.6, 8), dark, 0.35, 0.8, 0, shed);
  for (let i = 0; i < 12; i++) {
    const y = 0.25 + i * 0.05;
    add(new THREE.BoxGeometry(0.012, 0.012, 1.6), dark, -0.35, y, 0, shed);
    add(new THREE.BoxGeometry(0.012, 0.012, 1.6), dark, 0.35, y, 0, shed);
  }

  const beater = new THREE.Group(); beater.position.set(0, H + 0.15, 0); loom.add(beater);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.9), iron, 0, 0.45, 0, beater);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.9), iron, 0, 0.45, 0, beater);
  for (let i = 0; i < 10; i++) add(new THREE.BoxGeometry(0.012, 0.012, 0.9), dark, -0.22 + i * 0.12, 0.45, 0, beater);
  const shuttle = add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 10), wood, 0, 0.45, 0, beater);
  shuttle.userData.floating = true;
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), brass, 0.05, 0.45, 0, beater);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6), brass, -0.05, 0.45, 0, beater);
  const bobbin = add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), crimson, 0, 0.45, 0, beater);
  bobbin.userData.floating = true;

  const threads = [];
  for (let i = 0; i < 24; i++) {
    const t = add(new THREE.CylinderGeometry(0.005, 0.005, 1.6, 4), dark, -0.35 + i * 0.05, 0.8, 0, loom);
    threads.push(t);
  }

  camera.position.set(4.2, 3.2, 5.4); camera.lookAt(0, 0.9, 0);
  controls.target.set(0, 0.9, 0); controls.update();

  ui.addSlider('Harness Shed Phase', -1.0, 1.0, 0.65, 0.05, v => {
    frameL.rotation.y = -v * Math.PI;
    frameR.rotation.y = v * Math.PI;
    for (let i = 0; i < threads.length; i++) threads[i].rotation.z = v * (i / threads.length) * Math.PI * 2;
  });
  ui.addSlider('Shuttle Throw X', -1.2, 1.2, 0.4, 0.1, v => { shuttle.position.x = v; });
  ui.addSlider('Beater Reed Swing', 0, 28, 8, 2, v => { beater.rotation.z = v * 0.06; });
  ui.addToggle('Indigo Stripes', true, v => { threads.forEach(t => t.visible = v); });
  ui.addButton('Reset Loom', () => { frameL.rotation.y = 0; frameR.rotation.y = 0; shuttle.position.x = 0.4; beater.rotation.z = 0; });

  return { update() {} };
}