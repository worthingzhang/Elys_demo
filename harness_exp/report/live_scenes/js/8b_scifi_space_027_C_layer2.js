export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, bunker } = registry;
  const turretBase = new THREE.Group();
  turretBase.position.y = 10;
  mainStructure.add(turretBase);

  // Azimuth bearing ring
  const bearingRingGeo = new THREE.CylinderGeometry(3, 3, 8, 16);
  const bearingMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.8, roughness: 0.3 });
  const bearingRing = new THREE.Mesh(bearingRingGeo, bearingMat);
  bearingRing.rotation.x = -Math.PI / 2;
  turretBase.add(bearingRing);

  // Armored turret housing
  const turretGeo = new THREE.BoxGeometry(8, 6, 8);
  const turretMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.2 });
  const turret = new THREE.Mesh(turretGeo, turretMat);
  turret.position.y = 6;
  turret.rotation.x = -Math.PI / 2;
  turret.castShadow = true;
  turret.receiveShadow = true;
  turretBase.add(turret);

  // Twin accelerator rails
  const railGeo = new THREE.CylinderGeometry(0.8, 0.8, 12, 16);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x884444, metalness: 0.7, roughness: 0.4 });
  const rail1 = new THREE.Mesh(railGeo, railMat);
  rail1.position.y = 6;
  rail1.position.x = 4;
  rail1.rotation.x = -Math.PI / 2;
  rail1.rotation.y = -Math.PI / 2;
  turretBase.add(rail1);

  const rail2 = new THREE.Mesh(railGeo, railMat);
  rail2.position.y = 6;
  rail2.position.x = -4;
  rail2.rotation.x = -Math.PI / 2;
  rail2.rotation.y = Math.PI / 2;
  turretBase.add(rail2);

  // Copper induction coils
  const coilGeo = new THREE.CylinderGeometry(0.1, 0.1, 10, 8);
  const coilMat = new THREE.MeshStandardMaterial({ color: 0x884444, metalness: 0.7, roughness: 0.4 });
  for (let i = 0; i < 8; i++) {
    const coil = new THREE.Mesh(coilGeo, coilMat);
    coil.position.y = 6;
    coil.position.x = 4;
    coil.position.z = 0;
    coil.rotation.y = i * Math.PI / 4;
    coil.position.z += Math.sin(i * Math.PI / 4) * 2;
    coil.position.x += Math.cos(i * Math.PI / 4) * 2;
    rail1.add(coil);
  }

  for (let i = 0; i < 8; i++) {
    const coil = new THREE.Mesh(coilGeo, coilMat);
    coil.position.y = 6;
    coil.position.x = -4;
    coil.position.z = 0;
    coil.rotation.y = i * Math.PI / 4;
    coil.position.z += Math.sin(i * Math.PI / 4) * 2;
    coil.position.x += Math.cos(i * Math.PI / 4) * 2;
    rail2.add(coil);
  }

  // Capacitor banks
  const capGeo = new THREE.CylinderGeometry(1.5, 1.5, 6, 8);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, metalness: 0.8, roughness: 0.3 });
  const cap1 = new THREE.Mesh(capGeo, capMat);
  cap1.position.y = 10;
  cap1.position.x = 8;
  cap1.rotation.x = -Math.PI / 2;
  turretBase.add(cap1);

  const cap2 = new THREE.Mesh(capGeo, capMat);
  cap2.position.y = 10;
  cap2.position.x = -8;
  cap2.rotation.x = -Math.PI / 2;
  turretBase.add(cap2);

  // Elevation cylinders
  const elevGeo = new THREE.CylinderGeometry(0.5, 0.5, 4, 8);
  const elevMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.3 });
  const elev1 = new THREE.Mesh(elevGeo, elevMat);
  elev1.position.y = 10;
  elev1.position.x = 4;
  elev1.rotation.x = -Math.PI / 2;
  turretBase.add(elev1);

  const elev2 = new THREE.Mesh(elevGeo, elevMat);
  elev2.position.y = 10;
  elev2.position.x = -4;
  elev2.rotation.x = -Math.PI / 2;
  turretBase.add(elev2);

  // Register components
  registry.turretBase = turretBase;
  registry.rail1 = rail1;
  registry.rail2 = rail2;
  registry.cap1 = cap1;
  registry.cap2 = cap2;
  registry.elev1 = elev1;
  registry.elev2 = elev2;

  // Camera framing
  camera.position.set(0, 25, 35);
  controls.target.set(0, 10, 0);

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
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: intensity });
    cap1.material = cap2.material = glowMat;
    rail1.material = rail2.material = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: intensity });
  });
}