export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add ribbed concrete floor details (hazard curbs and cable trays)
  const floorDetails = new THREE.Group();
  registry.floorDetails = floorDetails;
  scene.add(floorDetails);

  // Hazard curbs (yellow, along edges of ground)
  const curbGeo = new THREE.BoxGeometry(0.5, 0.2, 0.5);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe6c800, roughness: 0.4, metalness: 0.6 });
  for (let x = -9.5; x <= 9.5; x += 1.5) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(x, 0.1, 9.5);
    floorDetails.add(curb);
  }
  for (let z = -9.5; z <= 9.5; z += 1.5) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(9.5, 0.1, z);
    floorDetails.add(curb);
  }

  // Cable trays (black steel, along ground edges)
  const trayGeo = new THREE.BoxGeometry(0.2, 0.1, 0.2);
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7, metalness: 0.3 });
  for (let x = -9.5; x <= 9.5; x += 2) {
    const tray = new THREE.Mesh(trayGeo, trayMat);
    tray.position.set(x, 0.05, 9.5);
    floorDetails.add(tray);
  }
  for (let z = -9.5; z <= 9.5; z += 2) {
    const tray = new THREE.Mesh(trayGeo, trayMat);
    tray.position.set(9.5, 0.05, z);
    floorDetails.add(tray);
  }

  // Thruster accelerator grid (multi-ring perforated molybdenum)
  const gridGroup = new THREE.Group();
  registry.gridGroup = gridGroup;
  registry.thrusterHousing.add(gridGroup);

  const gridMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 3; i++) {
    const ringGeo = new THREE.TorusGeometry(1.2 + i * 0.1, 0.05, 32, 64);
    const ring = new THREE.Mesh(ringGeo, gridMat);
    ring.position.z = -1.5 + i * 0.2;
    gridGroup.add(ring);
  }

  // Plasma plume (translucent electric-blue cone)
  const plumeGroup = new THREE.Group();
  registry.plumeGroup = plumeGroup;
  registry.thrusterHousing.add(plumeGroup);

  const plumeGeo = new THREE.ConeGeometry(1.5, 3, 32);
  const plumeMat = new THREE.MeshPhysicalMaterial({
    color: 0x00aaff,
    transparent: true,
    opacity: 0.6,
    roughness: 0.1,
    metalness: 0.2,
    transmission: 0.8
  });
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.position.z = -2.5;
  plumeMesh.scale.set(1, 1, 0.8);
  plumeGroup.add(plumeMesh);

  // Copper feed lines (braided, from tanks to thruster)
  const feedLines = new THREE.Group();
  registry.feedLines = feedLines;
  registry.mainStructure.add(feedLines);

  const lineGeo = new THREE.CylinderGeometry(0.05, 0.05, 2, 16);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.3, metalness: 0.7 });
  const line1 = new THREE.Mesh(lineGeo, lineMat);
  line1.position.set(-4, 0.5, 1);
  line1.rotation.x = Math.PI / 2;
  line1.rotation.z = Math.PI / 4;
  feedLines.add(line1);

  const line2 = new THREE.Mesh(lineGeo, lineMat);
  line2.position.set(-4, 0.5, 3);
  line2.rotation.x = Math.PI / 2;
  line2.rotation.z = -Math.PI / 4;
  feedLines.add(line2);

  // Adjust camera for better view of plume and grid
  camera.position.set(8, 4, 6);
  controls.target.set(0, 0.5, 0);
}