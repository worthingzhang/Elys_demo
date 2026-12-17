export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const hex = new THREE.BufferGeometry();
  const v = [];
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; v.push(Math.cos(a), 0.15, Math.sin(a)); }
  hex.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  hex.computeVertexNormals();

  const salt = new THREE.MeshStandardMaterial({ color: 0xF2F2F2, roughness: 0.55, metalness: 0.05 });
  const brine = new THREE.MeshStandardMaterial({ color: 0x8FC4E8, roughness: 0.05, metalness: 0.95 });
  const heapMat = new THREE.MeshStandardMaterial({ color: 0xE8E8E8, roughness: 0.45, metalness: 0.2 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6B4E3A, roughness: 0.9, metalness: 0.1 });
  const skyMat = new THREE.MeshStandardMaterial({ color: 0x8FC4E8, transparent: true, opacity: 0.95 });

  scene.background = new THREE.Color(0x8FC4E8);
  scene.add(new THREE.HemisphereLight(0xBFD4FF, 0x3A3A3A, 0.9));
  const key = new THREE.DirectionalLight(0xFFB080, 1.6);
  key.position.set(4, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -8; key.shadow.camera.right = 8;
  key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
  scene.add(key);

  const pan = new THREE.Group(); pan.userData.isGround = true; scene.add(pan);
  const hexSize = 1.6, rows = 4, cols = 5, r = hexSize * 0.95;
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0xE8E8E8, roughness: 0.6, metalness: 0.15 });
  const brineMat = new THREE.MeshStandardMaterial({ color: 0x8FC4E8, roughness: 0.05, metalness: 0.95 });
  const cells = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const g = new THREE.Group(); g.position.set(j * hexSize * 1.5 - cols * hexSize / 2, 0, i * hexSize * 1.5 - rows * hexSize / 2);
    pan.add(g);
    const h = add(hex, ridgeMat, 0, hexSize * 0.15, 0, g);
    h.scale.set(hexSize, hexSize * 0.3, hexSize);
    const b = add(hex, brineMat, 0, hexSize * 0.15 - 0.04, 0, g);
    b.scale.set(hexSize * 0.9, hexSize * 0.04, hexSize * 0.9);
    b.rotation.x = -Math.PI / 2;
    cells.push({ g, h, b });
  }
  const heapGeo = new THREE.ConeGeometry(0.55, 0.9, 8);
  const heaps = [];
  for (let i = 0; i < 3; i++) {
    const h = add(heapGeo, heapMat, cols * hexSize * 1.5 + i * hexSize * 1.6, hexSize * 0.45, 0, pan);
    h.rotation.x = -Math.PI / 2; heaps.push(h);
  }
  const stakeGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.6, 8);
  const stakes = [];
  for (let i = 0; i < 2; i++) {
    const s = add(stakeGeo, wood, -cols * hexSize * 1.5 - i * hexSize * 1.6, hexSize * 0.8, 0, pan);
    s.rotation.x = -Math.PI / 2; stakes.push(s);
  }
  const sisal = add(new THREE.CylinderGeometry(0.006, 0.006, 1.6, 8), wood, -cols * hexSize * 1.5, hexSize * 0.8, 0, pan);
  sisal.rotation.x = -Math.PI / 2;
  const shovel = add(new THREE.CylinderGeometry(0.05, 0.12, 0.9, 8), wood, cols * hexSize * 1.5 + hexSize * 0.8, hexSize * 0.45, 0, pan);
  shovel.rotation.x = -Math.PI / 2;
  const blade = add(new THREE.CylinderGeometry(0.12, 0.12, 0.35, 8), brineMat, cols * hexSize * 1.5 + hexSize * 0.8, hexSize * 0.45 - 0.175, 0, pan);
  blade.rotation.x = -Math.PI / 2;

  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (v) => {
    cells.forEach(c => { c.b.scale.y = v * 0.04; c.b.position.y = hexSize * 0.15 - 0.04 - v * 0.04; });
  });
  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (v) => {
    const t = v / 100;
    scene.background.setHSL(t * 0.8, 0.85, 0.55);
    key.color.setHSL(t * 0.8, 0.85, 0.55);
    skyMat.color.setHSL(t * 0.8, 0.85, 0.55);
    brineMat.color.setHSL(t * 0.8, 0.85, 0.55);
  });
  ui.addToggle('Ridge Relief Boost', false, (v) => {
    cells.forEach(c => { c.h.scale.set(hexSize * (v ? 1.35 : 1), hexSize * 0.3 * (v ? 1.35 : 1), hexSize * (v ? 1.35 : 1)); });
  });

  camera.position.set(9, 6, 11); camera.lookAt(0, 1, 0);
  controls.target.set(0, 1, 0); controls.update();
}