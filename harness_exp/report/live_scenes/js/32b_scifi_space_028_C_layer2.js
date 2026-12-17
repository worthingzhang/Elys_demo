export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add concentric multi-ring perforated molybdenum accelerator grid at thruster rear
  const gridGroup = new THREE.Group();
  registry.gridGroup = gridGroup;
  registry.mainStructure.add(gridGroup);

  // Grid rings (3 concentric, perforated, molybdenum)
  const gridMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 });
  const ringGeo = new THREE.CylinderGeometry(0.8, 1.0, 0.1, 32);
  const ring1 = new THREE.Mesh(ringGeo, gridMat);
  const ring2 = new THREE.Mesh(ringGeo, gridMat);
  const ring3 = new THREE.Mesh(ringGeo, gridMat);
  ring1.position.set(0, 0.5, 1.5); // rear of thruster
  ring2.position.set(0, 0.5, 1.2);
  ring3.position.set(0, 0.5, 0.9);
  gridGroup.add(ring1, ring2, ring3);

  // Add translucent electric-blue plasma plume (cone, coaxial, stops before deflector)
  const plumeGeo = new THREE.ConeGeometry(1.5, 4, 32);
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0x00aaff, transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.3 });
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.position.set(0, 0.5, 2.5); // behind thruster, facing +Z
  plume.rotation.y = Math.PI;
  gridGroup.add(plume);
  registry.plume = plume;

  // Add braided copper feed lines from tanks to thruster
  const feedLines = new THREE.Group();
  registry.feedLines = feedLines;
  registry.mainStructure.add(feedLines);

  // Line 1: from tank1 to thruster
  const lineGeo = new THREE.CylinderGeometry(0.05, 0.05, 4, 16);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.4, metalness: 0.7 });
  const line1 = new THREE.Mesh(lineGeo, lineMat);
  line1.position.set(-4, 0.5, 1); // midpoint between tank1 and thruster
  line1.rotation.y = Math.PI / 2;
  feedLines.add(line1);

  // Line 2: from tank2 to thruster
  const line2 = new THREE.Mesh(lineGeo, lineMat);
  line2.position.set(-4, 0.5, 3); // midpoint between tank2 and thruster
  line2.rotation.y = Math.PI / 2;
  feedLines.add(line2);

  // Add yellow hazard curbs around test pad (on ground, y=0)
  const curbGroup = new THREE.Group();
  registry.curbGroup = curbGroup;
  registry.ground.add(curbGroup);

  const curbGeo = new THREE.BoxGeometry(0.5, 0.1, 0.5);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xe6c800, roughness: 0.4, metalness: 0.6 });
  const curb1 = new THREE.Mesh(curbGeo, curbMat);
  const curb2 = new THREE.Mesh(curbGeo, curbMat);
  const curb3 = new THREE.Mesh(curbGeo, curbMat);
  const curb4 = new THREE.Mesh(curbGeo, curbMat);
  curb1.position.set(-9, 0, 0); curb2.position.set(9, 0, 0); curb3.position.set(0, 0, -9); curb4.position.set(0, 0, 9);
  curbGroup.add(curb1, curb2, curb3, curb4);

  // Add floor cable trays (on ground, y=0, near thruster)
  const trayGroup = new THREE.Group();
  registry.trayGroup = trayGroup;
  registry.ground.add(trayGroup);

  const trayGeo = new THREE.BoxGeometry(0.3, 0.1, 0.3);
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.7 });
  const tray1 = new THREE.Mesh(trayGeo, trayMat);
  const tray2 = new THREE.Mesh(trayGeo, trayMat);
  tray1.position.set(-2, 0, 0); tray2.position.set(2, 0, 0);
  trayGroup.add(tray1, tray2);

  // Minor camera adjustment for better 3/4 view framing
  camera.position.set(8, 4, 6);
  controls.target.set(0, 0.5, 0);
}