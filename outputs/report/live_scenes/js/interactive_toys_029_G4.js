export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.6, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const coral = M(0xff6a4a), ivory = M(0xf2efe4), steel = M(0x9aa0a6, 0.5, 0.9), oak = M(0x5a3a22), charcoal = M(0x2b2b2b), brass = M(0xd4af37, 0.3, 0.7);

  scene.background = new THREE.Color(0x1a1f28);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a2a30, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  scene.add(key);

  const plinth = new THREE.Group(); plinth.userData.isGround = true; scene.add(plinth);
  add(new THREE.BoxGeometry(1.6, 0.12, 1.6), oak, 0, 0.06, 0, plinth);
  add(new THREE.BoxGeometry(1.6, 0.06, 1.6), steel, 0, 0.18, 0, plinth);
  add(new THREE.BoxGeometry(0.06, 0.06, 1.5), steel, -0.75, 0.18, 0.75, plinth);
  add(new THREE.BoxGeometry(0.06, 0.06, 1.5), steel, 0.75, 0.18, 0.75, plinth);

  const miura = new THREE.Group(); miura.position.set(0, 0.18, 0); scene.add(miura);
  const panelSize = 0.35, cols = 4, rows = 4;
  const facets = [], creases = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const g = new THREE.Group(); g.position.set(c * panelSize - 0.5, 0, r * panelSize - 0.5); miura.add(g);
    const p = add(new THREE.BoxGeometry(panelSize, panelSize, 0.04), r % 2 === c % 2 ? coral : ivory, 0, panelSize / 2, 0, g);
    p.rotation.y = Math.PI / 2;
    facets.push(p);
    for (let i = 0; i < 4; i++) {
      const rib = add(new THREE.BoxGeometry(panelSize, 0.015, 0.015), charcoal, 0, panelSize / 2, 0, g);
      rib.rotation.y = Math.PI / 2;
      creases.push(rib);
    }
  }
  const pro = add(new THREE.TorusGeometry(0.09, 0.012, 8, 24), brass, 0, 0.09, 0.05, scene);
  pro.rotation.x = Math.PI / 2;

  let foldAngle = 0.71, dualTone = false;
  const apply = () => {
    const a = foldAngle;
    facets.forEach((f, i) => {
      const r = Math.floor(i / cols), c = i % cols;
      f.rotation.y = a * (r % 2 === c % 2 ? 1 : -1);
      f.material = dualTone ? (r % 2 === c % 2 ? coral : ivory) : (r % 2 === c % 2 ? coral : ivory);
    });
    creases.forEach((c, i) => {
      const r = Math.floor(i / cols), c2 = i % cols;
      c.material.color.set(dualTone ? (r % 2 === c2 % 2 ? 0xd02030 : 0x1e50ff) : charcoal.color);
    });
  };
  apply();

  ui.addSlider('Miura Fold Angle', 5, 82, 42, 2, v => { foldAngle = v * Math.PI / 180; apply(); });
  ui.addToggle('Dual-Tone / Wire Creases', false, v => { dualTone = v; apply(); });
  ui.addButton('Flat Sheet / Accordion', () => { foldAngle = 0.05; apply(); });

  camera.position.set(2.2, 1.6, 2.6); camera.lookAt(0, 0.3, 0);
  controls.target.set(0, 0.3, 0); controls.update();
  return { update() {} };
}