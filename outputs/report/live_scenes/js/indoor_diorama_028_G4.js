export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const M = (c, r = 0.6, mt = 0.25) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const iron = M(0x2b2b30, 0.45, 0.85), oak = M(0x6b4a2b, 0.6, 0.1), marble = M(0xd8d2c8, 0.35, 0.9), rubber = M(0x555555, 0.9, 0.05);

  scene.background = new THREE.Color(0xbfd8ff);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x3a3a3a, 0.7));
  const key = new THREE.DirectionalLight(0xfff2e0, 1.1);
  key.position.set(6, 9, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -8; key.shadow.camera.right = 8; key.shadow.camera.top = 8; key.shadow.camera.bottom = -8;
  scene.add(key);
  const lamp = new THREE.PointLight(0xffb060, 2.2, 12); lamp.position.set(0, 2.6, 0); scene.add(lamp);

  const floor = add(new THREE.BoxGeometry(24, 0.5, 24), M(0x2a2a2a, 0.9, 0.05), 0, -0.25, 0, scene);
  floor.userData.isGround = true;

  // Press: twin bed rails, carriage, spoked crank, ink bed
  const press = new THREE.Group(); press.userData.isGround = true; scene.add(press);
  add(new THREE.BoxGeometry(1.6, 0.12, 0.9), iron, 0, 0.06, 0, press);
  add(new THREE.BoxGeometry(1.6, 0.12, 0.06), iron, 0, 0.18, 0.45, press);
  add(new THREE.BoxGeometry(1.6, 0.12, 0.06), iron, 0, 0.18, -0.45, press);
  const bed = new THREE.Group(); bed.position.set(0, 0.18, 0); press.add(bed);
  add(new THREE.BoxGeometry(1.4, 0.06, 0.06), iron, 0, 0, 0, bed);
  const carriage = new THREE.Group(); carriage.position.set(0, 0.18, 0); bed.add(carriage);
  add(new THREE.BoxGeometry(0.9, 0.14, 0.14), iron, 0, 0, 0, carriage);
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 24), iron, 0, 0.27, 0, carriage);
  const crank = new THREE.Group(); crank.position.set(0.32, 0.27, 0); carriage.add(crank);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 12), iron, 0, 0, 0, crank);
  for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(0.03, 0.03, 0.38), iron, Math.cos(i * Math.PI / 4) * 0.03, Math.sin(i * Math.PI / 4) * 0.03, 0, crank);
  const wheel = new THREE.Group(); wheel.position.set(0.32, 0.27, 0); carriage.add(wheel);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24), iron, 0, 0, 0, wheel);
  const wheelMat = M(0x2b2b30, 0.5, 0.9);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24), wheelMat, 0, 0, 0, wheel);
  const wheelR = add(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 24), wheelMat, 0, 0, 0, wheel);
  wheelR.rotation.z = Math.PI / 2;

  // Type-case cabinet: angled, grid compartments
  const cabinet = new THREE.Group(); cabinet.userData.isGround = true; scene.add(cabinet);
  add(new THREE.BoxGeometry(1.4, 1.6, 0.6), oak, 0, 0.8, 3.2, cabinet);
  add(new THREE.BoxGeometry(1.4, 0.12, 0.6), oak, 0, 1.7, 3.2, cabinet);
  add(new THREE.BoxGeometry(1.4, 1.6, 0.06), oak, 0, 0.8, 3.25, cabinet);
  add(new THREE.BoxGeometry(1.4, 1.6, 0.06), oak, 0, 0.8, 3.14, cabinet);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 1.6, 0.06), oak, -0.55 + i * 0.35, 0.8, 3.2, cabinet);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 1.6, 0.06), oak, 0.55 - i * 0.35, 0.8, 3.2, cabinet);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 0.12, 0.6), oak, -0.55 + i * 0.35, 1.7, 3.2, cabinet);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 0.12, 0.6), oak, 0.55 - i * 0.35, 1.7, 3.2, cabinet);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 0.12, 0.6), oak, -0.55 + i * 0.35, 0.8, 3.2, cabinet);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.3, 0.12, 0.6), oak, 0.55 - i * 0.35, 0.8, 3.2, cabinet);

  // Inking slab table
  const table = new THREE.Group(); table.userData.isGround = true; scene.add(table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.2, 0.