export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const hex = new THREE.ConeGeometry(0.55, 0.35, 6);
  const mat = new THREE.MeshStandardMaterial({ color: 0xF2F2F2, roughness: 0.7 });
  const brine = new THREE.MeshStandardMaterial({ color: 0x9FC4E8, metalness: 0.95, roughness: 0.15 });
  const sky = new THREE.MeshStandardMaterial({ color: 0x87CEEB, transparent: true, opacity: 0.95 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6B4E3A, roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3A2A1E, roughness: 0.9 });

  scene.background = new THREE.Color(0x87CEEB);
  scene.add(new THREE.HemisphereLight(0xBFD4FF, 0x2A2A2A, 0.9));
  const key = new THREE.DirectionalLight(0xFFD9B0, 1.1);
  key.position.set(4, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = -6; key.shadow.camera.right = 6;
  key.shadow.camera.top = 6; key.shadow.camera.bottom = -6; scene.add(key);

  const pan = new THREE.Group(); pan.userData.isGround = true; scene.add(pan);
  const hexSize = 1.6, rows = 4, cols = 5;
  const hexes = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = c - cols / 2, z = r - rows / 2;
    const g = new THREE.Group(); g.position.set(x * hexSize * 1.15, 0, z * hexSize * 1.15); pan.add(g);
    add(hex, mat, 0, 0.17, 0, g); add(hex, mat, 0, 0.17, 0, g).rotation.y = Math.PI / 6;
    add(hex, mat, 0, 0.17, 0, g).rotation.y = -Math.PI / 6;
    add(hex, mat, 0, 0.17, 0, g).rotation.y = Math.PI / 3;
    add(hex, mat, 0, 0.17, 0, g).rotation.y = -Math.PI / 3;
    add(hex, mat, 0, 0.17, 0, g).rotation.y = Math.PI / 2;
    add(hex, brine, 0, 0.05, 0, g);
    hexes.push(g);
  }

  const heapGeo = new THREE.ConeGeometry(0.6, 0.9, 6);
  const heaps = [];
  for (let i = 0; i < 3; i++) {
    const h = add(heapGeo, mat, 3.2 + i * 1.6, 0.45, 0, pan);
    h.rotation.y = i * 0.5; h.scale.set(1, 1, 1); heaps.push(h);
  }

  const stakeGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8);
  const stakes = [];
  for (let i = 0; i < 2; i++) {
    const s = add(stakeGeo, dark, -3.2 + i * 1.6, 0.8, 0, pan);
    s.rotation.z = i * 0.3; stakes.push(s);
  }
  add(new THREE.CylinderGeometry(0.006, 0.006, 1.6, 4), dark, -1.6, 0.8, 0, pan).rotation.z = 0.35;

  const shovel = new THREE.Group(); shovel.position.set(1.6, 0, 0.4); pan.add(shovel);
  add(new THREE.BoxGeometry(0.35, 0.06, 0.06), wood, 0, 0, 0, shovel);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.35), wood, 0, 0, 0, shovel).rotation.z = 0.35;

  camera.position.set(7, 5, 8); camera.lookAt(0, 0.5, 0); controls.target.set(0, 0.5, 0); controls.update();

  let depth = 0.55, tint = 65, boost = false;
  const apply = () => {
    hexes.forEach(g => { g.children[5].scale.y = depth; g.children[5].position.y = 0.05 - depth / 2; });
    scene.background.setHSL(0.05 + tint / 100, 0.7, 0.55 - tint / 100);
    key.color.setHSL(0.05 + tint / 100, 0.7, 0.55 - tint / 100);
    sky.color.setHSL(0.05 + tint / 100, 0.7, 0.55 - tint / 100);
    sky.opacity = 0.95 - tint / 200;
  };
  ui.addSlider('Brine Flood Depth', 0, 1, 0.55, 0.05, v => { depth = v; apply(); });
  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, v => { tint = v; apply(); });
  ui.addToggle('Ridge Relief Boost', false, v => { boost = v; hexes.forEach(g => { g.children[0].scale.y = 0.17 + (v ? 0.12 : 0.05); }); });

  apply();
  return { update() {} };
}