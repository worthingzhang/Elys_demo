export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.9, mt = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const wood = M(0xc9a87a, 0.75), mud = M(0x3a2f22, 0.95), moss = M(0x2f6b3a, 0.9), rock = M(0x5a5046, 0.95);
  const water = new THREE.MeshStandardMaterial({ color: 0x2f6b8a, transparent: true, opacity: 0.95, roughness: 0.15, metalness: 0.1, flatShading: true });
  const hemi = new THREE.HemisphereLight(0xbfd8e8, 0x5a4a3a, 0.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 1.4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14; sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
  sun.position.set(12, 16, 10); scene.add(sun);
  scene.background = new THREE.Color(0x9fc4d8);

  // Grounded stepped banks (y=0) + creek bed
  const bank = new THREE.Group(); bank.userData.isGround = true; scene.add(bank);
  add(new THREE.BoxGeometry(12, 0.4, 6), rock, 0, 0.2, 0, bank);
  add(new THREE.BoxGeometry(10, 0.3, 5), rock, 0, 0.55, 0, bank);
  add(new THREE.BoxGeometry(8, 0.25, 4), rock, 0, 0.85, 0, bank);
  add(new THREE.BoxGeometry(10, 0.2, 10), rock, 0, 1.1, 0, bank);
  add(new THREE.BoxGeometry(10, 0.15, 10), moss, 0, 1.25, 0, bank);
  add(new THREE.BoxGeometry(10, 0.1, 10), water, 0, 1.35, 0, bank);

  // Upper pond shelf (y=1.35) + spillway
  const pond = new THREE.Group(); pond.userData.isGround = true; pond.position.y = 1.35; scene.add(pond);
  add(new THREE.BoxGeometry(8, 0.3, 6), water, 0, 0.15, 0, pond);
  add(new THREE.BoxGeometry(8, 0.25, 6), water, 0, 0.35, 0, pond);
  add(new THREE.BoxGeometry(8, 0.2, 6), water, 0, 0.5, 0, pond);
  add(new THREE.BoxGeometry(8, 0.15, 6), water, 0, 0.6, 0, pond);
  add(new THREE.BoxGeometry(8, 0.1, 6), water, 0, 0.65, 0, pond);
  add(new THREE.BoxGeometry(8, 0.05, 6), water, 0, 0.7, 0, pond);

  // Curved arched dam (grounded at y=0, spans banks)
  const dam = new THREE.Group(); dam.userData.isGround = true; scene.add(dam);
  const logGeo = new THREE.CylinderGeometry(0.16, 0.16, 2.2, 12);
  for (let i = 0; i < 14; i++) {
    const a = i / 13 * Math.PI * 2, x = Math.cos(a) * 3.6, z = Math.sin(a) * 3.6;
    add(logGeo, wood, x, 0.11, z, dam);
    add(new THREE.BoxGeometry(0.22, 0.22, 0.22), mud, x, 0.11, z, dam);
  }
  add(new THREE.BoxGeometry(7.2, 0.5, 0.5), mud, 0, 0.25, 3.6, dam);
  add(new THREE.BoxGeometry(7.2, 0.5, 0.5), mud, 0, 0.25, -3.6, dam);

  // Spillway ribbons (drops flush down dam front)
  for (let i = 0; i < 6; i++) {
    const y = 0.05 + i * 0.15;
    add(new THREE.BoxGeometry(0.18, 0.06, 1.6), water, 0, y, 3.6, pond);
  }

  // Beaver lodge half-anchored on upper pond shore
  const lodge = new THREE.Group(); lodge.userData.isGround = true; scene.add(lodge);
  add(new THREE.CylinderGeometry(1.1, 1.3, 1.6, 12), wood, 0, 0.8, 0, lodge);
  add(new THREE.CylinderGeometry(0.9, 0.9, 0.9, 12), mud, 0, 1.35, 0, lodge);
  add(new THREE.CylinderGeometry(0.7, 0.7, 0.7, 12), wood, 0, 1.75, 0, lodge);
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 12), mud, 0, 2.05, 0, lodge);

  // Four gnawed stumps along upper pond shore
  const stumpGeo = new THREE.CylinderGeometry(0.22, 0.26, 1.4, 10);
  for (let i = -1; i <= 2; i++) add(stumpGeo, wood, i * 1.6, 0.7, 0, lodge);

  // Water level slider
  ui.addSlider('Upper Pond Water Level', 0.5, 1.35, 1.05, 0.05, (v) => {
    pond.position.y = v;
    pond.scale.setScalar(v);
    spillway.position.y = v;
  });

  // Lodge cutaway toggle
  ui.addToggle('Lodge Cutaway View', false, (v) => {
    const cut = lodge.children[1];
    cut.material.transparent = true; cut.material.opacity = v ? 0.5 : 0.0;
  });

  // Sun elevation slider
  ui.addSlider('Woodland Sun Elevation', 12, 72, 40, 5, (v) => {
    const r = v * Math.PI / 180;
    sun.position.set(Math.cos(r) * 16, Math.sin(r) * 16, 10);
    sun.intensity = 1.4 + (v - 40) * 0.02;
  });

  camera.position.set(14, 10, 16); camera.lookAt(0, 1.5, 0);
  controls.target.set(0, 1.5, 0); controls.update();
}