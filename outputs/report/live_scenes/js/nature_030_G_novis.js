export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.9, mt = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  scene.background = new THREE.Color(0x9fc4b0);
  const hemi = new THREE.HemisphereLight(0xbfd8d0, 0x4a5a3a, 0.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6); sun.position.set(14, 20, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -20; sun.shadow.camera.right = 20; sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20; scene.add(sun);

  // Grounded creek bed + stepped banks (y=0)
  const bed = add(new THREE.BoxGeometry(22, 0.3, 14), M(0x3a4a3a, 0.95), 0, 0.15, 0);
  const bankGeo = new THREE.BoxGeometry(10, 0.5, 2.2);
  const rockMat = M(0x5a6a4a, 0.9), mossMat = M(0x2f5a3a, 0.95);
  add(bankGeo, rockMat, -5, 0.25, 0); add(bankGeo, rockMat, 5, 0.25, 0);
  add(bankGeo, rockMat, -5, 0.5, 0); add(bankGeo, rockMat, 5, 0.5, 0);
  add(bankGeo, rockMat, -5, 0.75, 0); add(bankGeo, rockMat, 5, 0.75, 0);

  // Upper pond (grounded at y=0.75) + spillway
  const pond = new THREE.Group(); pond.userData.isGround = true; scene.add(pond);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a5a7a, transparent: true, opacity: 0.95, roughness: 0.15, metalness: 0.1, flatShading: true });
  const waterTop = add(new THREE.BoxGeometry(10, 0.06, 8), waterMat, 0, 0.75, 0, pond);
  const spill = add(new THREE.BoxGeometry(0.5, 0.04, 10), waterMat, 0, 0.75, 0, pond);
  const spillMat = new THREE.MeshStandardMaterial({ color: 0x3a6a5a, transparent: true, opacity: 0.85, roughness: 0.15, metalness: 0.1 });
  add(new THREE.BoxGeometry(0.5, 0.04, 10), spillMat, 0, 0.75, 0, pond);

  // Arched dam (grounded, spans bank-to-bank)
  const dam = new THREE.Group(); dam.userData.floating = true; scene.add(dam);
  const woodMat = M(0xe8d8b8, 0.75, 0.05), mudMat = M(0x3a3a3a, 0.9);
  const span = 10, h = 1.6, r = Math.sqrt(span * span / 4 + h * h);
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2, x = Math.cos(a) * span / 2, z = Math.sin(a) * span / 2;
    add(new THREE.BoxGeometry(0.5, h, 0.5), woodMat, x, h / 2, z, dam);
    add(new THREE.BoxGeometry(0.5, h, 0.5), mudMat, x, h / 2, z, dam);
  }
  add(new THREE.BoxGeometry(span, 0.3, 0.3), mudMat, 0, h + 0.15, 0, dam);

  // Beaver lodge (half-anchored on upper pond shore, separate from dam)
  const lodge = new THREE.Group(); lodge.userData.isGround = true; scene.add(lodge);
  const stickMat = M(0x8a6a4a, 0.85), mudMat2 = M(0x5a4a3a, 0.9);
  add(new THREE.CylinderGeometry(1.4, 1.6, 2.2, 12), mudMat2, 0, 1.1, 0, lodge);
  add(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 12), stickMat, 0, 2.0, 0, lodge);
  const cutMat = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, transparent: true, opacity: 0.5, roughness: 0.85, metalness: 0.05 });
  const cut = add(new THREE.CylinderGeometry(0.9, 0.9, 1.0, 12), cutMat, 0, 1.5, 0, lodge);

  // Gnawed stumps
  const stumpMat = M(0xc8a878, 0.7, 0.05);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    add(new THREE.CylinderGeometry(0.22, 0.28, 1.1, 8), stumpMat, Math.cos(a) * 2.2, 0.55, Math.sin(a) * 2.2, scene);
  }

  // Water level slider
  ui.addSlider('Upper Pond Water Level', 0.5, 1.35, 1.05, 0.05, (v) => {
    pond.position.y = v;
    waterTop.scale.y = v;
    spill.scale.y = v;
  });

  // Lodge cutaway toggle
  ui.addToggle('Lodge Cutaway View', false, (v) => {
    cutMat.opacity = v ? 0.5 : 0.0;
    cutMat.transparent = true;
  });

  // Sun elevation slider
  ui.addSlider('Woodland Sun Elevation', 12, 72, 40, 5, (v) => {
    const a = v * Math.PI / 180;
    sun.position.set(Math.cos(a) * 22, Math.sin(a) * 22, 14);
    sun.intensity = 1.6 + (v - 40) * 0.05;
  });

  camera.position.set(16, 12, 18); camera.lookAt(0, 1, 0);
  controls.target.set(0, 1, 0); controls.update();
}