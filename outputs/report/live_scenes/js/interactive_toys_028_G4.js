export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { CylinderGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, Color, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, r = 0.5, mt = 0.3, e = 0.05) => new MeshStandardMaterial({ color: c, roughness: r, metalness: mt, emissive: e, emissiveIntensity: e ? 0.8 : 0 });

  scene.background = new Color(0x14161a);
  const hemi = new THREE.HemisphereLight(0x8899bb, 0x222222, 0.6); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.6, 2.4, 1.8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);

  const pedestal = new Group(); pedestal.userData.isGround = true; scene.add(pedestal);
  add(new CylinderGeometry(0.26, 0.3, 0.5, 20), M(0x3a3f45, 0.55, 0.9), 0, 0.25, 0, pedestal);
  add(new CylinderGeometry(0.3, 0.34, 0.06, 20), M(0x8a5a2b, 0.35, 0.9), 0, 0.53, 0, pedestal);
  add(new CylinderGeometry(0.32, 0.32, 0.04, 20), M(0x8a5a2b, 0.35, 0.9), 0, 0.57, 0, pedestal);
  const dial = add(new CylinderGeometry(0.12, 0.14, 0.08, 16), M(0x1a1a1a, 0.4, 0.8), 0, 0.62, 0, pedestal);
  add(new CylinderGeometry(0.15, 0.15, 0.02, 16), M(0x2a2a2a, 0.5, 0.6), 0, 0.65, 0, pedestal);
  const needle = add(new CylinderGeometry(0.012, 0.012, 0.18, 4), M(0xffcc00, 0.2, 0.9), 0, 0.65, 0, pedestal);
  needle.rotation.z = Math.PI / 2;

  const dish = new Group(); dish.position.y = 0.62; pedestal.add(dish);
  add(new CylinderGeometry(0.36, 0.36, 0.06, 24), M(0xf2f2f2, 0.9, 0.1), 0, 0, 0, dish);
  add(new CylinderGeometry(0.38, 0.38, 0.02, 24), M(0x2a2a2a, 0.5, 0.6), 0, 0.03, 0, dish);
  const fluid = add(new CylinderGeometry(0.35, 0.35, 0.03, 24), M(0x0a0a0a, 0.15, 0.95), 0, 0.045, 0, dish);
  const spikes = new Group(); dish.add(spikes);
  const N = 16, R = 0.34, H = 0.12;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2, r = R * (0.35 + 0.65 * Math.random());
    const s = new ConeGeometry(r, H, 1, 1, true, 0, Math.PI * 2);
    const sm = M(0x0a0a0a, 0.15, 0.95); sm.flatShading = true; spikes.add(new Mesh(s, sm).translateX(Math.cos(a) * r).translateZ(Math.sin(a) * r));
  }
  const rim = new Group(); rim.position.y = 0.045; dish.add(rim);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    add(new CylinderGeometry(0.006, 0.006, 0.012, 6), M(0xffffff, 0.2, 0.0), Math.cos(a) * 0.35, 0, Math.sin(a) * 0.35, rim);
  }

  camera.position.set(1.4, 1.2, 1.6); camera.lookAt(0, 0.35, 0);
  controls.target.set(0, 0.35, 0); controls.update();

  let t = 0, pulse = true;
  const apply = () => {
    const c = ui.get('Magnet Current');
    needle.rotation.z = c * 0.06;
    const h = ui.get('Rim Light Hue') / 360;
    rim.children.forEach((l, i) => { const k = new THREE.Color(); k.setHSL(h + (i / 16 - 0.5) * 0.12, 0.85, 0.5); l.material.emissive.set(k); l.material.emissiveIntensity = 0.9; });
    const r = pulse ? Math.sin(t * 2) * 0.04 : 0;
    spikes.children.forEach((s, i) => { s.scale.y = 1 + r * (0.5 + i / N * 0.5); s.rotation.z = r * (i / N); });
    t += dt;
  };
  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, apply);
  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, apply);
  ui.addToggle('Magnetic Pulse Mode', true, v => { pulse = v; apply(); });
  ui.addButton('Reset View', () => { camera.position.set(1.4, 1.2, 1.6); controls.target.set(0, 0.35, 0); controls.update(); });
  apply();
  return { update(dt) { t += dt; if (pulse) spikes.children.forEach((s, i) => s.scale.y = 1 + Math.sin(t * 2 + i) * 0.04); } };
}