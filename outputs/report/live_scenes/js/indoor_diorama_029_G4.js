export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, e, ei, r, mt) => new THREE.MeshStandardMaterial({ color: c, emissive: e || 0x000000, emissiveIntensity: ei || 0, roughness: r, metalness: mt || 0.6 });
  scene.background = new THREE.Color(0x0a0a10);
  scene.add(new THREE.HemisphereLight(0x334455, 0x111111, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(6, 8, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  // Ground
  const floor = add(new THREE.BoxGeometry(12, 0.15, 12), M(0x14161a, 0x000000, 0, 0.95), 0, -0.075, 0); floor.userData.isGround = true;

  // Breadboard table (grounded)
  const table = new THREE.Group(); table.position.y = 0.05; scene.add(table);
  add(new THREE.BoxGeometry(6.2, 0.12, 6.2), M(0x8a8f96, 0x000000, 0, 0.55), 0, 0.06, 0, table);
  add(new THREE.BoxGeometry(6.0, 0.06, 6.0), M(0x9aa0a8, 0x000000, 0, 0.35), 0, 0.15, 0, table);
  const legGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.55, 12);
  [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]].forEach(([x, z]) => {
    const leg = add(legGeo, M(0x555a60, 0x000000, 0, 0.7), x, 0.275, z, table);
    add(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 12), M(0x22262c, 0x000000, 0, 0.9), x, 0.02, z, table);
  });

  // Laser head + beam
  const laser = new THREE.Group(); laser.position.set(-1.4, 0.05, 0.3); table.add(laser);
  add(new THREE.BoxGeometry(0.22, 0.18, 0.22), M(0x9aa0a8, 0x000000, 0, 0.4), 0, 0.09, 0, laser);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 12), M(0x22262c, 0x000000, 0, 0.9), 0, 0.27, 0, laser);
  const beamMat = M(0x00ff00, 0x00ff00, 2.5, 0.15, 0.3);
  const beam = add(new THREE.CylinderGeometry(0.012, 0.012, 3.2, 8), beamMat, 0, 0.5, 0, laser);
  beam.rotation.z = Math.PI / 2;

  // Beam splitter (45° cube)
  const splitter = new THREE.Group(); splitter.position.set(1.4, 0.05, 0.3); table.add(splitter);
  add(new THREE.BoxGeometry(0.32, 0.32, 0.32), M(0x8a8f96, 0x000000, 0, 0.5), 0, 0.16, 0, splitter);
  add(new THREE.BoxGeometry(0.3, 0.3, 0.3), M(0x9aa0a8, 0x000000, 0, 0.4), 0, 0.19, 0, splitter);
  const splitMat = M(0x00ff00, 0x00ff00, 2.5, 0.15, 0.3);
  const split = add(new THREE.CylinderGeometry(0.012, 0.012, 3.2, 8), splitMat, 0, 0.5, 0, splitter);
  split.rotation.z = Math.PI / 2;

  // Steering mirrors (twin, 45° apart)
  const mirrors = [];
  const mirrorMat = M(0x8a8f96, 0x000000, 0, 0.35, 0.6);
  const mirrorGeo = new THREE.BoxGeometry(0.16, 0.16, 0.02);
  const mirrorPos = [[1.4, 0.3], [-1.4, 0.3]];
  mirrorPos.forEach(([x, z]) => {
    const m = new THREE.Group(); m.position.set(x, 0.05, z); table.add(m);
    add(new THREE.BoxGeometry(0.22, 0.22, 0.22), M(0x9aa0a8, 0x000000, 0, 0.4), 0, 0.09, 0, m);
    add(new THREE.BoxGeometry(0.18, 0.18, 0.02), mirrorMat, 0, 0.19, 0, m);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 8), beamMat, 0, 0.27, 0, m);
    mirrors.push(m);
  });

  // Detector screen + bullseye
  const screen = new THREE.Group(); screen.position.set(0, 0.05, -1.4); table.add(screen);
  add(new THREE.BoxGeometry(1.6, 0.06, 1.6), M(0x0a0a10, 0x000000, 0, 0.9, 0.1), 0, 0.03, 0, screen);
  add(new THREE.BoxGeometry(1.4, 0.04, 1.4), M(0x14161a, 0x000000, 0, 0.9, 0.1), 0, 0.05, 0, screen);
  const bull = add(new THREE.SphereGeometry(0.09, 16, 12), M(0xff0000, 0xff0000, 3.5, 0.15, 0.3), 0, 0.07, 0, screen);
  bull.material.emissiveIntensity = 3.5;

  // UI
  const colors = [0x00ff00, 0xff0000, 0x00ffff];
  let idx = 0;
  ui.addSlider('Mirror 2 Micro-Tilt', -15, 15, 0, 1, (v) => { mirrors[1].rotation.x = v * Math.PI / 180; });
  ui.addButton('Switch Wavelength', () => { idx = (idx + 1) % 3; beamMat.color.set(colors[idx]); splitMat.color.set(colors[idx]); bull.material.color.set(colors[idx]); bull.material.emissive.set(colors[idx]); });
  ui.addToggle('Cleanroom Work Lights', false, (v) => { scene.background.set(v ? 0x111118 : 0x0a0a10); key.intensity = v ? 2.2 : 1.1; });

  camera.position.set(4, 3, 6); camera.lookAt(0, 0.5, 0);
  return { update() {} };
}