export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.6, mt = 0.1, o = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, transparent: o > 0, opacity: o });
  const coral = M(0xff6a4a, 0.55, 0.1), ivory = M(0xf2efe4, 0.55, 0.1), steel = M(0x9aa0a6, 0.35, 0.85), oak = M(0x3a2a18, 0.85, 0.05), charcoal = M(0x2b2b2b, 0.8, 0.0), brass = M(0xd4af37, 0.35, 0.2);

  scene.background = new THREE.Color(0xeef2f8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b5a4a, 0.9));
  const key = new THREE.DirectionalLight(0xfff2d8, 1.6); key.position.set(3, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.6); rim.position.set(-4, 3, -3); scene.add(rim);

  const plinth = new THREE.Group(); plinth.userData.isGround = true; scene.add(plinth);
  add(new THREE.BoxGeometry(1.6, 0.12, 1.0), oak, 0, 0.06, 0, plinth);
  add(new THREE.BoxGeometry(1.6, 0.06, 1.0), steel, 0, 0.15, 0, plinth);
  add(new THREE.BoxGeometry(1.6, 0.02, 0.14), steel, 0, 0.22, 0.57, plinth);
  add(new THREE.BoxGeometry(1.6, 0.02, 0.14), steel, 0, 0.22, -0.57, plinth);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 12), brass, 0, 0.45, 0.57, plinth);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 12), brass, 0, 0.45, -0.57, plinth);

  const miura = new THREE.Group(); miura.userData.floating = true; miura.position.set(0, 0.22, 0); scene.add(miura);
  const W = 1.4, H = 0.9, N = 4, panelW = W / N, panelH = H / N;
  const panels = [], creases = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const g = new THREE.BoxGeometry(panelW, panelH, 0.04);
    const p = add(g, i % 2 === j % 2 ? coral : ivory, -W / 2 + (i + 0.5) * panelW, H / 2 - (j + 0.5) * panelH, 0, miura);
    p.userData.panel = true; panels.push(p);
    for (let k = 0; k < 2; k++) {
      const c = add(new THREE.BoxGeometry(panelW, 0.015, 0.04), charcoal, -W / 2 + (i + 0.5) * panelW, H / 2 - (j + 0.5) * panelH + (k ? panelH / 2 : -panelH / 2), 0, miura);
      c.userData.crease = true; creases.push(c);
    }
  }
  const arc = add(new THREE.TorusGeometry(0.09, 0.012, 8, 32), brass, 0, 0.45, 0.57, plinth);
  arc.rotation.x = Math.PI / 2;

  const apply = (a) => { const r = a * Math.PI / 180; miura.rotation.x = r; miura.rotation.z = r; panels.forEach((p, k) => { const x = (k % N) - N / 2, z = Math.floor(k / N) - N / 2; p.position.set(x * panelW, H / 2 - (z + 0.5) * panelH, 0); p.rotation.x = -r; p.rotation.z = r; }); };
  apply(42);

  ui.addSlider('Miura Fold Angle', 5, 82, 42, 2, apply);
  ui.addToggle('Dual-Tone / Wire Creases', false, (v) => { panels.forEach((p, k) => { p.material = v ? (k % 2 === 0 ? coral : ivory) : (k % 2 === 0 ? coral : ivory); }); creases.forEach(c => { c.material.color.set(v ? charcoal : brass); }); });
  ui.addButton('Flat Sheet / Accordion', () => { apply(5); });

  camera.position.set(2.2, 1.6, 2.6); camera.lookAt(0, 0.4, 0);
  controls.target.set(0, 0.4, 0); controls.update();
}