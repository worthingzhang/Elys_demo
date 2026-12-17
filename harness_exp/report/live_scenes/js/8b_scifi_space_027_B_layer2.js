export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, bunker } = registry;
  const turretBase = new THREE.Group();
  turretBase.position.y = 10; // sits atop bunker roof deck
  turretBase.position.x = 0;
  turretBase.position.z = 0;
  bunker.add(turretBase);

  // Geared azimuth bearing ring (steel)
  const bearingRingGeo = new THREE.CylinderGeometry(3, 3, 10, 16);
  const bearingMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.8, roughness: 0.3 });
  const bearingRing = new THREE.Mesh(bearingRingGeo, bearingMat);
  bearingRing.rotation.x = -Math.PI / 2;
  turretBase.add(bearingRing);

  // Armored turret housing (gunmetal)
  const turretGeo = new THREE.CylinderGeometry(4, 4, 12, 16);
  const turretMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.9, roughness: 0.2 });
  const turret = new THREE.Mesh(turretGeo, turretMat);
  turret.rotation.x = -Math.PI / 2;
  turret.position.y = 6; // centered atop bearing ring
  turretBase.add(turret);

  // Twin parallel accelerator rails + coils
  const railLength = 10;
  const railWidth = 0.5;
  const railHeight = 0.2;
  const railGeo = new THREE.BoxGeometry(railLength, railHeight, railWidth);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x884444, metalness: 0.7, roughness: 0.4 });
  const rail1 = new THREE.Mesh(railGeo, railMat);
  rail1.position.set(0, 0, 0);
  rail1.position.z = -railLength / 2;
  rail1.position.x = -railLength / 2;
  rail1.rotation.x = -Math.PI / 2;
  rail1.position.y = 6; // inside turret
  turret.add(rail1);

  const rail2 = rail1.clone();
  rail2.position.z = railLength / 2;
  rail2.position.x = railLength / 2;
  turret.add(rail2);

  // Copper induction coils (exposed, evenly spaced)
  const coilGeo = new THREE.CylinderGeometry(0.1, 0.1, 2, 8);
  const coilMat = new THREE.MeshStandardMaterial({ color: 0x886644, metalness: 0.9, roughness: 0.1 });
  for (let i = 0; i < 10; i++) {
    const coil = new THREE.Mesh(coilGeo, coilMat);
    coil.position.set(0, 0, 0);
    coil.position.z = i * 0.5;
    coil.position.x = i * 0.5;
    coil.rotation.x = -Math.PI / 2;
    coil.position.y = 6;
    if (i % 2 === 0) {
      coil.position.z = -railLength / 2 + i * 0.5;
      coil.position.x = -railLength / 2 + i * 0.5;
    } else {
      coil.position.z = railLength / 2 - i * 0.5;
      coil.position.x = railLength / 2 - i * 0.5;
    }
    rail1.add(coil);
  }

  for (let i = 0; i < 10; i++) {
    const coil = new THREE.Mesh(coilGeo, coilMat);
    coil.position.set(0, 0, 0);
    coil.position.z = i * 0.5;
    coil.position.x = i * 0.5;
    coil.rotation.x = -Math.PI / 2;
    coil.position.y = 6;
    if (i % 2 === 0) {
      coil.position.z = -railLength / 2 + i * 0.5;
      coil.position.x = -railLength / 2 + i * 0.5;
    } else {
      coil.position.z = railLength / 2 - i * 0.5;
      coil.position.x = railLength / 2 - i * 0.5;
    }
    rail2.add(coil);
  }

  // Plasma busbars (glowing cyan)
  const busbarGeo = new THREE.BoxGeometry(0.1, 0.1, 10);
  const busbarMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.8 });
  const busbar1 = new THREE.Mesh(busbarGeo, busbarMat);
  busbar1.position.set(0, 0, 0);
  busbar1.position.z = -railLength / 2;
  busbar1.position.x = -railLength / 2;
  busbar1.rotation.x = -Math.PI / 2;
  busbar1.position.y = 6;
  rail1.add(busbar1);

  const busbar2 = busbar1.clone();
  busbar2.position.z = railLength / 2;
  busbar2.position.x = railLength / 2;
  rail2.add(busbar2);

  // Capacitor banks (cylinders, rear)
  const capGeo = new THREE.CylinderGeometry(1, 1, 5, 8);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, metalness: 0.7, roughness: 0.5 });
  const cap1 = new THREE.Mesh(capGeo, capMat);
  cap1.position.set(0, 0, 0);
  cap1.position.y = 12;
  cap1.position.x = 5;
  cap1.rotation.x = -Math.PI / 2;
  turretBase.add(cap1);

  const cap2 = cap1.clone();
  cap2.position.x = -5;
  turretBase.add(cap2);

  // Hydraulic elevation cylinders (flanking breech)
  const hydGeo = new THREE.CylinderGeometry(0.5, 0.5, 3, 8);
  const hydMat = new THREE.MeshStandardMaterial({ color: 0x884444, metalness: 0.8, roughness: 0.3 });
  const hyd1 = new THREE.Mesh(hydGeo, hydMat);
  hyd1.position.set(0, 0, 0);
  hyd1.position.y = 6;
  hyd1.position.x = 2;
  hyd1.rotation.x = -Math.PI / 2;
  turret.add(hyd1);

  const hyd2 = hyd1.clone();
  hyd2.position.x = -2;
  turret.add(hyd2);

  // Register new components
  registry.turretBase = turretBase;
  registry.turret = turret;
  registry.rail1 = rail1;
  registry.rail2 = rail2;
  registry.cap1 = cap1;
  registry.cap2 = cap2;
  registry.hyd1 = hyd1;
  registry.hyd2 = hyd2;

  // UI controls
  ui.addSlider('Turret Azimuth', -135, 135, 25, 5, (val) => {
    turretBase.rotation.y = THREE.MathUtils.degToRad(val);
  });

  ui.addSlider('Barrel Elevation', 5, 65, 28, 3, (val) => {
    const angle = THREE.MathUtils.degToRad(val);
    rail1.rotation.x = angle;
    rail2.rotation.x = angle;
  });

  ui.addSlider('Capacitor Charge', 0, 100, 75, 5, (val) => {
    const intensity = val / 100;
    cap1.material.color.setHSL(0, 1, 0.5 + intensity * 0.3);
    cap2.material.color.setHSL(0, 1, 0.5 + intensity * 0.3);
    busbar1.material.opacity = intensity * 0.8;
    busbar2.material.opacity = intensity * 0.8;
  });

  // Camera tweak for better view
  camera.position.set(0, 30, 25);
  controls.target.set(0, 10, 0);
}