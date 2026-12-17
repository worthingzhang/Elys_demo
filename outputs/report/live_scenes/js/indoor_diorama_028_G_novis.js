export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const M = (c, r = 0.6, mt = 0.4) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const iron = M(0x2b2b30, 0.35, 0.7), oak = M(0x6b4a2b, 0.85, 0.05), marble = M(0xe8e4dd, 0.25, 0.05),
    rubber = M(0x555555, 0.9, 0.0), steel = M(0x9aa0a6, 0.3, 0.9), dark = M(0x1a1a1e, 0.5, 0.8);

  scene.background = new THREE.Color(0xbfd4e8);
  scene.add(new THREE.HemisphereLight(0xdfe8f4, 0x2a2a2a, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(6, 9, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const lamp = new THREE.PointLight(0xffb060, 2.2, 12); lamp.position.set(0, 2.4, 0); scene.add(lamp);

  // Loft floor
  add(new THREE.BoxGeometry(24, 0.5, 24), M(0x2a2a2a, 0.9, 0), 0, -0.25, 0, scene);
  const floor = new THREE.Group(); floor.userData.isGround = true; scene.add(floor);

  // Press: grounded group
  const press = new THREE.Group(); press.userData.isGround = true; floor.add(press);
  add(new THREE.BoxGeometry(1.6, 0.15, 0.9), iron, 0, 0.075, 0, press);
  add(new THREE.BoxGeometry(1.6, 0.06, 0.06), iron, 0, 0.24, 0.42, press);
  add(new THREE.BoxGeometry(1.6, 0.06, 0.06), iron, 0, 0.24, -0.42, press);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.9), iron, -0.75, 0.24, 0, press);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.9), iron, 0.75, 0.24, 0, press);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), iron, 0, 0.24, 0.42, press);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), iron, 0, 0.24, -0.42, press);
  const bed = new THREE.Group(); bed.position.set(0, 0.24, 0); press.add(bed);
  add(new THREE.BoxGeometry(1.5, 0.05, 0.05), steel, 0, 0, 0, bed);
  add(new THREE.BoxGeometry(1.5, 0.05, 0.05), steel, 0, 0, 0.35, bed);
  const cyl = new THREE.Group(); cyl.position.set(0, 0.05, 0.35); bed.add(cyl);
  add(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), iron, 0, 0, 0, cyl);
  const wheel = new THREE.Group(); wheel.position.set(0.55, 0, 0.06); cyl.add(wheel);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 16), steel, 0, 0, 0, wheel);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; add(new THREE.BoxGeometry(0.03, 0.5, 0.03), steel, Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.06, wheel); }
  const crank = new THREE.Group(); crank.position.set(0.55, 0, 0.06); wheel.add(crank);
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 12), steel, 0, 0, 0, crank);

  // Type-case cabinet (grounded, angled)
  const caseG = new THREE.Group(); caseG.userData.isGround = true; floor.add(caseG);
  add(new THREE.BoxGeometry(1.4, 1.2, 0.9), oak, 0, 0.6, 0, caseG);
  add(new THREE.BoxGeometry(1.4, 0.12, 0.06), dark, 0, 1.14, 0.45, caseG);
  add(new THREE.BoxGeometry(1.4, 0.12, 0.06), dark, 0, 1.14, -0.45, caseG);
  add(new THREE.BoxGeometry(0.06, 1.2, 0.9), dark, -0.7, 0.6, 0, caseG);
  add(new THREE.BoxGeometry(0.06, 1.2, 0.9), dark, 0.7, 0.6, 0, caseG);
  for (let i = 0; i < 4; i++) { const y = 0.15 + i * 0.24; add(new THREE.BoxGeometry(1.3, 0.04, 0.04), dark, 0, y, 0.45, caseG); add(new THREE.BoxGeometry(1.3, 0.04, 0.04), dark, 0, y, -0.45, caseG); }
  for (let i = 0; i < 4; i++) { const x = -0.35 + i * 0.35; add(new THREE.BoxGeometry(0.04, 0.04, 0.86), dark, x, 0.6, 0, caseG); }

  // Inking table (grounded)
  const table = new THREE.Group(); table.userData.isGround = true; floor.add(table);
  add(new THREE.BoxGeometry(1.1, 0.06, 0.9), oak, 0, 0.03, 0, table);
  add(new THREE.BoxGeometry(1.1, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.9), dark, -0.55, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.9), dark, 0.55, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0.45, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, -0.45, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.06), dark, 0, 0.57, 0, table);
  add(new THREE.BoxGeometry(0.9, 0.06