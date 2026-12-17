export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, r = 0.7, mt = 0.4, e = 0x000000, ei = 0) => new MeshStandardMaterial({ color: c, roughness: r, metalness: mt, emissive: e, emissiveIntensity: ei });

  scene.background = new Color(0x05050a);
  scene.fog = new THREE.Fog(0x05050a, 22, 50);
  scene.add(new THREE.HemisphereLight(0x334455, 0x111111, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(8, 12, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); scene.add(key);
  const fill = new THREE.DirectionalLight(0x88aaff, 0.5); fill.position.set(-6, 6, -8); scene.add(fill);

  // Grounded test pad + ribbed floor + yellow curbs + cable trays
  const pad = add(new BoxGeometry(16, 0.6, 16), M(0x2a2f35, 0.95, 0.05), 0, -0.3, 0);
  pad.userData.isGround = true;
  add(new BoxGeometry(16, 0.06, 16), M(0x1a1f24, 0.9, 0.05), 0, 0.3, 0);
  const ribGeo = new BoxGeometry(16, 0.08, 0.5);
  for (let i = 0; i < 10; i++) add(ribGeo, M(0x1a1f24, 0.9, 0.05), 0, 0.04 + i * 0.5, -7.5);
  for (let i = 0; i < 10; i++) add(ribGeo, M(0x1a1f24, 0.9, 0.05), 0, 0.04 + i * 0.5, 7.5);
  const curbMat = M(0xffcc00, 0.8, 0.3);
  for (let i = -7; i <= 7; i++) add(new BoxGeometry(0.35, 0.18, 15), curbMat, i * 1.1, 0.09, 0);
  for (let i = -7; i <= 7; i++) add(new BoxGeometry(15, 0.18, 0.35), curbMat, 0, 0.09, i * 1.1);
  const trayMat = M(0x333333, 0.9, 0.05);
  add(new BoxGeometry(14, 0.12, 14), trayMat, 0, 0.12, 0);

  // Thrust cradle group (grounded, legs at y=0)
  const cradle = new Group(); cradle.position.set(0, 0, 0); scene.add(cradle);
  add(new BoxGeometry(3.2, 0.5, 3.2), M(0x8a8f95, 0.6, 0.7), 0, 0.25, 0, cradle);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    const leg = add(new CylinderGeometry(0.12, 0.12, 1.6, 8), M(0x8a8f95, 0.6, 0.7), i * 0.9, 0.8, j * 0.9, cradle);
    leg.rotation.z = i * 0.35; leg.rotation.x = j * 0.35;
  }
  add(new CylinderGeometry(1.1, 1.1, 0.15, 20), M(0x8a8f95, 0.6, 0.7), 0, 1.75, 0, cradle);

  // Ion thruster assembly (grounded inside cradle)
  const thruster = new Group(); thruster.position.set(0, 1.75, 0); cradle.add(thruster);
  add(new CylinderGeometry(0.9, 1.1, 2.2, 20), M(0xd8dde2, 0.5, 0.9), 0, 0, 0, thruster);
  const gridMat = M(0x9aa0a6, 0.5, 0.9);
  for (let i = 0; i < 5; i++) {
    const r = 0.35 + i * 0.22;
    add(new CylinderGeometry(r, r, 0.06, 20), gridMat, 0, 1.1 + i * 0.16, 0, thruster);
    add(new CylinderGeometry(r, r, 0.06, 20), gridMat, 0, 1.1 + i * 0.16, 0, thruster);
  }
  add(new CylinderGeometry(1.15, 1.15, 0.08, 20), M(0x9aa0a6, 0.5, 0.9), 0, 1.1, 0, thruster);

  // Plasma plume (translucent blue, coaxial from grid)
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0x0066ff, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.1, emissive: 0x0066ff, emissiveIntensity: 0.6 });
  const plume = add(new ConeGeometry(0.9, 4.5, 20, 1, true), plumeMat, 0, 1.1, 0, thruster);
  plume.rotation.x = Math.PI / 2;

  // Rear curved blast deflector wall (grounded, behind thruster)
  const deflector = new Group(); deflector.position.set(0, 0, 3.5); scene.add(deflector);
  add(new CylinderGeometry(2.2, 2.2, 0.15, 24), M(0x2a2f35, 0.7, 0.5), 0, 0.075, 0, deflector);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    add(new BoxGeometry(0.06, 2.4, 0.06), M(0x2a2f35, 0.7, 0.5), Math.cos(a) * 1.9, 1.2, Math.sin(a) * 1.9, deflector);
  }

  // Xenon feed cylinders + copper lines (grounded, offset side)
  const feed = new Group(); feed.position.set(-2.2, 0, 0); scene.add(feed);
  const cylMat = M(0xd8dde2, 0.5, 0.9);
  for (let i = 0; i < 2; i++) {
    const c = add(new CylinderGeometry(0.22, 0.22, 1.6, 16), cylMat, i * 1.1, 0.8, 0, feed);
    c.rotation.z = i * 0.35;
  }
  const lineMat = M(0xb08d4a, 0.4, 0.8);
  add(new CylinderGeometry(0.03, 0.03, 1.6, 8), lineMat, -1.1, 0.8, 0, feed);
  add(new CylinderGeometry(0.03, 0.03, 1.6, 8), lineMat, 1.1, 0.8, 0, feed);

  // Camera framing
  camera.position.set(9, 7, 11); camera.lookAt(0, 1.5, 0);
  controls.target.set(0, 1.5, 0); controls.update();

  // UI
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (v) => {
    const k = v / 100;
    plumeMat.opacity = 0.55 + k * 0.45;
    plumeMat.emissiveIntensity = 0.6 + k * 0.9;
    plume.scale.y = 4.5 * k;
  });
  ui.addToggle('Test Cell Overhead Lights', false, (v) => {
    key.intensity = v ? 1.6 : 0.2;
    fill.intensity = v ? 0.9 : 0.15;
    scene.background.set(v ? 0x1a2028 : 0x05050a);
  });
  ui.addToggle('Grid Thermal Glow', true, (v) => {
    gridMat.emissiveIntensity = v ? 0.5 : 0;
    gridMat.emissive.set(v ? 0xff6600 : 0x000000);
  });
  ui.addButton('Reset View', () => { camera.position.set(9, 7, 11); controls.target.set(0, 1.5, 0); controls.update(); });

  return { update() {} };
}