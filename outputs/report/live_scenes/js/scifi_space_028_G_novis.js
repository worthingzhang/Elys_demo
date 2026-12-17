export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color } = THREE;
  scene.background = new Color(0x05050a);
  scene.fog = new THREE.Fog(0x05050a, 18, 45);

  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const M = (c, r = 0.7, mt = 0.6, e = 0x000000, ei = 0) =>
    new MeshStandardMaterial({ color: c, roughness: r, metalness: mt, emissive: e, emissiveIntensity: ei });

  // Grounded test cell
  const floor = add(new BoxGeometry(24, 0.6, 24), M(0x1a1a1e, 0.95, 0.05), 0, -0.3, 0, scene);
  floor.userData.isGround = true;
  const curbMat = M(0xffb300, 0.7, 0.3);
  for (let i = -10; i <= 10; i++) add(new BoxGeometry(0.35, 0.35, 22), curbMat, i * 1.6, 0.15, 0, scene);
  const trayMat = M(0x3a3a3a, 0.9, 0.1);
  for (let i = -6; i <= 6; i++) add(new BoxGeometry(0.12, 0.06, 22), trayMat, i * 2.2, 0.03, 0, scene);

  // Thrust cradle (grounded parent)
  const thrusterGroup = new Group(); thrusterGroup.position.set(0, 0, 0); scene.add(thrusterGroup);
  const steel = M(0x8a8f96, 0.5, 0.7);
  const legGeo = new BoxGeometry(0.5, 1.6, 0.5);
  [[-1.2, -0.6], [1.2, -0.6], [-1.2, 0.6], [1.2, 0.6]].forEach(([x, z]) => add(legGeo, steel, x, 0.8, z, thrusterGroup));
  const frameMat = M(0xb9b9b9, 0.4, 0.8);
  add(new BoxGeometry(2.4, 0.3, 2.4), frameMat, 0, 1.9, 0, thrusterGroup);
  add(new BoxGeometry(2.6, 0.15, 2.6), frameMat, 0, 2.5, 0, thrusterGroup);

  // Ion thruster assembly (nested in cradle)
  const thruster = new Group(); thruster.position.set(0, 2.1, 0); thrusterGroup.add(thruster);
  const tiMat = M(0xd8d8d8, 0.4, 0.9);
  const cuMat = M(0xc9a06a, 0.3, 0.9);
  const body = add(new CylinderGeometry(0.75, 0.75, 1.6, 20), tiMat, 0, 0, 0, thruster);
  body.rotation.z = Math.PI / 2;
  const gridMat = M(0x9a9a9a, 0.3, 0.9);
  for (let i = 0; i < 5; i++) {
    const r = 0.75 + i * 0.12;
    add(new CylinderGeometry(r, r, 0.06, 20), gridMat, 0, 0, 0, thruster);
  }
  const nozzleMat = M(0x555555, 0.3, 0.9);
  add(new CylinderGeometry(0.9, 0.9, 0.3, 20), nozzleMat, 0, 0.85, 0, thruster);
  const plumeMat = new MeshStandardMaterial({ color: 0x0a66ff, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.1, emissive: 0x0a66ff, emissiveIntensity: 0.6 });
  const plume = add(new ConeGeometry(0.95, 3.2, 20), plumeMat, 0, 0.95, 0, thruster);
  plume.rotation.z = Math.PI / 2;

  // Blast deflector (grounded, curved rear)
  const deflector = new Group(); deflector.position.set(0, 0, 3.6); scene.add(deflector);
  const defMat = M(0x2b2b30, 0.6, 0.7);
  add(new CylinderGeometry(2.2, 2.2, 0.25, 24), defMat, 0, 0.12, 0, deflector);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    add(new BoxGeometry(0.08, 2.6, 0.08), defMat, Math.cos(a) * 1.9, 1.3, Math.sin(a) * 1.9, deflector);
  }

  // Xenon feed tanks + copper lines (grounded)
  const tankMat = M(0xd8dde2, 0.35, 0.95);
  const tankGeo = new CylinderGeometry(0.32, 0.32, 1.4, 16);
  const tank1 = add(tankGeo, tankMat, -2.2, 0.7, 0, scene);
  tank1.rotation.z = Math.PI / 2;
  const tank2 = add(tankGeo, tankMat, -2.2, 0.7, 1.4, scene);
  tank2.rotation.z = Math.PI / 2;
  const lineMat = M(0x9a6a2a, 0.3, 0.9);
  add(new CylinderGeometry(0.04, 0.04, 1.6, 8), lineMat, -2.2, 0.7, 0.7, scene);
  add(new CylinderGeometry(0.04, 0.04, 1.6, 8), lineMat, -2.2, 0.7, 1.4, scene);

  // Lighting
  scene.add(new THREE.HemisphereLight(0x334455, 0x05050a, 0.4));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(6, 9, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); scene.add(key);

  camera.position.set(9, 6, 11); camera.lookAt(0, 1.5, 0);
  controls.target.set(0, 1.5, 0); controls.update();

  // UI
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (v) => {
    const k = v / 100;
    plume.scale.y = k * 3.2; plume.material.opacity = 0.55 + k * 0.45;
    plume.material.emissiveIntensity = 0.6 + k * 0.4;
    plume.material.color.setHSL(0, 1, 0.5 + k * 0.3);
  });
  ui.addToggle('Test Cell Overhead Lights', false, (v) => {
    key.intensity = v ? 1.1 : 0.25;
    scene.background.set(v ? 0x1a1a22 : 0x05050a);
  });
  ui.addToggle('Grid Thermal Glow', true, (v) => {
    plume.material.emissiveIntensity = v ? 0.6 : 0;
    plume.material.emissive.set(v ? 0x0a66ff : 0x000000);
  });
  ui.addButton('Reset View', () => { camera.position.set(9, 6, 11); controls.target.set(0, 1.5, 0); controls.update(); });
}