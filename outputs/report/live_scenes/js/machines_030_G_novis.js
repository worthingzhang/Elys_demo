export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.8 });
  const indigo = new THREE.MeshStandardMaterial({ color: 0x1a1a6a, roughness: 0.6 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf2e6c0, roughness: 0.7 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a02a, metalness: 0.9, roughness: 0.35 });
  const crimson = new THREE.MeshStandardMaterial({ color: 0x8b1a2b, roughness: 0.6 });

  scene.background = new THREE.Color(0xbfd8e8);
  scene.add(new THREE.HemisphereLight(0xfff0d0, 0x3a3a3a, 0.9));
  const key = new THREE.DirectionalLight(0xfff2d0, 1.6);
  key.position.set(6, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005;
  scene.add(key);

  const floor = add(new THREE.BoxGeometry(14, 0.3, 14), new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.9 }), 0, 0.15, 0, scene);
  floor.userData.isGround = true;

  const loom = new THREE.Group(); loom.userData.isGround = true; scene.add(loom);
  const W = 3.2, D = 2.6, H = 2.4;
  add(new THREE.BoxGeometry(W, 0.15, D), dark, 0, H + 0.07, 0, loom);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.12, H, 0.12), iron, sx * (W / 2 - 0.12), H / 2, sz * (D / 2 - 0.12), loom);
  add(new THREE.BoxGeometry(W, 0.22, 0.18), iron, 0, H + 0.22, D / 2 - 0.09, loom);
  add(new THREE.BoxGeometry(W, 0.22, 0.18), iron, 0, H + 0.22, -D / 2 + 0.09, loom);

  const warp = add(new THREE.CylinderGeometry(0.32, 0.32, 1.6, 24), iron, -W / 2 + 0.32, H + 0.8, D / 2 - 0.16, loom);
  warp.rotation.z = Math.PI / 2;
  const cloth = add(new THREE.CylinderGeometry(0.32, 0.32, 1.6, 24), iron, W / 2 - 0.32, H + 0.8, -D / 2 + 0.16, loom);
  cloth.rotation.z = Math.PI / 2;
  for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(0.012, 1.6, 0.012), new THREE.MeshStandardMaterial({ color: 0x1a1a6a }), -W / 2 + 0.32 + i * 0.16, H + 0.8, D / 2 - 0.16, loom);

  const shed = new THREE.Group(); shed.position.set(0, H + 0.8, 0); loom.add(shed);
  for (const s of [-1, 1]) {
    const f = add(new THREE.BoxGeometry(0.14, 1.4, 0.14), wood, s * (W / 2 - 0.32), 0.7, 0, shed);
    add(new THREE.BoxGeometry(0.14, 0.06, 0.14), iron, s * (W / 2 - 0.32), 1.42, 0, shed);
  }
  const shuttle = new THREE.Group(); shuttle.position.set(0, H + 0.8, 0); loom.add(shuttle);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 10), wood, 0, 0.09, 0, shuttle);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), brass, 0.05, 0.15, 0, shuttle);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), brass, -0.05, 0.15, 0, shuttle);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), crimson, 0, 0.24, 0, shuttle);

  const beater = new THREE.Group(); beater.position.set(0, H + 0.8, 0); loom.add(beater);
  add(new THREE.BoxGeometry(0.12, 0.12, 0.5), iron, 0, 0, 0, beater);
  for (let i = 0; i < 10; i++) add(new THREE.BoxGeometry(0.012, 0.12, 0.012), iron, i * 0.05 - 0.22, 0, 0, beater);
  add(new THREE.BoxGeometry(0.5, 0.04, 0.04), wood, 0, 0.12, 0.22, beater);

  const track = add(new THREE.BoxGeometry(W, 0.08, 0.08), iron, 0, H + 0.9, 0, loom);
  add(new THREE.BoxGeometry(W, 0.06, 0.06), cream, 0, H + 0.96, 0, loom);
  for (let i = 0; i < 10; i++) add(new THREE.BoxGeometry(0.012, 0.06, 0.06), cream, i * 0.16 - W / 2 + 0.16, H + 0.96, 0, loom);

  camera.position.set(5.5, 4.2, 6.5); camera.lookAt(0, 1.2, 0);
  controls.target.set(0, 1.2, 0); controls.update();

  ui.addSlider('Harness Shed Phase', -1.0, 1.0, 0.65, 0.05, (v) => {
    shed.rotation.y = v * Math.PI;
    shuttle.position.x = v * W / 2;
  });
  ui.addSlider('Shuttle Throw X', -1.2, 1.2, 0.4, 0.1, (v) => { shuttle.position.x = v; });
  ui.addSlider('Beater Reed Swing', 0, 28, 8, 2, (v) => { beater.rotation.z = v * 0.06; });
  ui.addToggle('Indigo Stripes', true, (on) => { stripes.visible = on; });
  ui.addButton('Reset Loom', () => { shed.rotation.y = 0.65 * Math.PI; shuttle.position.x = 0.4; beater.rotation.z = 8 * 0.06; });

  return { update() {} };
}