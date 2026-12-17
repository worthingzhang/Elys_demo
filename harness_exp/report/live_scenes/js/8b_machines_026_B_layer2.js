export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground } = registry;
  const pier = mainStructure.children[0]; // left pier
  const rightPier = mainStructure.children[1];
  const channel = mainStructure.children[2];

  // Deck leaves (Pratt truss) - symmetrical, hinged at pier centers
  const leafGeo = new THREE.BoxGeometry(16, 2, 8);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.8, roughness: 0.7 });
  const leftLeaf = new THREE.Mesh(leafGeo, leafMat);
  leftLeaf.position.set(-10, 0, 0); // aligned with left pier
  leftLeaf.rotation.y = -Math.PI / 2; // horizontal at 0°
  leftLeaf.userData.isDeck = true;

  const rightLeaf = leftLeaf.clone();
  rightLeaf.position.set(10, 0, 0);
  rightLeaf.rotation.y = Math.PI / 2; // mirrored
  rightLeaf.userData.isDeck = true;

  // Add roadway lanes & railings to each leaf
  const laneGeo = new THREE.BoxGeometry(14, 0.4, 6);
  const laneMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const lane = new THREE.Mesh(laneGeo, laneMat);
  lane.position.set(0, 0.2, 0);
  leftLeaf.add(lane);

  const railGeo = new THREE.BoxGeometry(14, 0.2, 6);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x8b0000 });
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.position.set(0, 0.4, 0);
  leftLeaf.add(rail);

  // Counterweight blocks (concrete) behind each pier
  const blockGeo = new THREE.BoxGeometry(4, 4, 8);
  const blockMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3 });
  const leftBlock = new THREE.Mesh(blockGeo, blockMat);
  leftBlock.position.set(-10, 0, -12); // behind left pier
  leftBlock.userData.isCounterweight = true;

  const rightBlock = leftBlock.clone();
  rightBlock.position.set(10, 0, 12); // mirrored
  rightBlock.userData.isCounterweight = true;

  // Gear quadrant racks (curved toothed)
  const gearGeo = new THREE.CylinderGeometry(2, 2, 12, 16);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x666666, metalness: 0.9 });
  const leftGear = new THREE.Mesh(gearGeo, gearMat);
  leftGear.position.set(-10, 0, -10);
  leftGear.rotation.x = -Math.PI / 2;
  leftGear.userData.isGear = true;

  const rightGear = leftGear.clone();
  rightGear.position.set(10, 0, 10);
  rightGear.rotation.x = Math.PI / 2;

  // Traffic barrier arms (red/white striped)
  const barrierGeo = new THREE.BoxGeometry(2, 1, 10);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x000000 });
  const leftBarrier = new THREE.Mesh(barrierGeo, barrierMat);
  leftBarrier.position.set(-10, 0, 0);
  leftBarrier.rotation.y = -Math.PI / 2;
  leftBarrier.userData.isBarrier = true;

  const rightBarrier = leftBarrier.clone();
  rightBarrier.position.set(10, 0, 0);
  rightBarrier.rotation.y = Math.PI / 2;

  // Beacon (glowing red)
  const beaconGeo = new THREE.SphereGeometry(0.5, 16, 16);
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 });
  const beacon = new THREE.Mesh(beaconGeo, beaconMat);
  beacon.position.set(0, 0, 0);
  beacon.userData.isBeacon = true;

  // Assemble into groups
  const leftLeafGroup = new THREE.Group();
  leftLeafGroup.add(leftLeaf);
  leftLeafGroup.add(lane);
  leftLeafGroup.add(rail);
  leftLeafGroup.position.set(-10, 0, 0);

  const rightLeafGroup = new THREE.Group();
  rightLeafGroup.add(rightLeaf);
  rightLeafGroup.add(lane);
  rightLeafGroup.add(rail);
  rightLeafGroup.position.set(10, 0, 0);

  const gearGroup = new THREE.Group();
  gearGroup.add(leftGear);
  gearGroup.add(rightGear);
  gearGroup.position.set(0, 0, 0);

  const barrierGroup = new THREE.Group();
  barrierGroup.add(leftBarrier);
  barrierGroup.add(rightBarrier);
  barrierGroup.position.set(0, 0, 0);

  // Register all new groups
  registry.leftLeaf = leftLeafGroup;
  registry.rightLeaf = rightLeafGroup;
  registry.gearRacks = gearGroup;
  registry.barriers = barrierGroup;
  registry.beacon = beacon;

  // Add to scene
  mainStructure.add(leftLeafGroup);
  mainStructure.add(rightLeafGroup);
  mainStructure.add(gearGroup);
  mainStructure.add(barrierGroup);
  scene.add(beacon);

  // UI controls
  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, (val) => {
    const angle = val * Math.PI / 180;
    leftLeafGroup.rotation.y = -angle;
    rightLeafGroup.rotation.y = angle;
    leftBlock.position.set(-10, 0, -12 + 10 * Math.sin(angle));
    rightBlock.position.set(10, 0, 12 - 10 * Math.sin(angle));
    leftBarrier.rotation.y = -angle;
    rightBarrier.rotation.y = angle;
  });

  ui.addToggle('Channel Night Beacons', true, (val) => {
    const lights = scene.children.filter(c => c.userData.isBeacon);
    lights.forEach(l => l.material.color.set(val ? 0xff0000 : 0x00ff00));
  });

  ui.addButton('Close / Open Span', () => {
    const openAngle = 72;
    const angle = 0;
    leftLeafGroup.rotation.y = -angle;
    rightLeafGroup.rotation.y = angle;
    leftBlock.position.set(-10, 0, -12);
    rightBlock.position.set(10, 0, 12);
    leftBarrier.rotation.y = -angle;
    rightBarrier.rotation.y = angle;
  });

  // Camera tweak for better view
  camera.position.set(0, 20, 30);
  controls.target.set(0, 0, 0);
}