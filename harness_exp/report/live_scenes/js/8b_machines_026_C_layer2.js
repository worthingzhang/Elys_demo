export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground } = registry;
  const pier = mainStructure.children[0]; // left pier
  const rightPier = mainStructure.children[1];
  const channel = mainStructure.children[2];

  // === Deck Leaves ===
  const leafGeo = new THREE.BoxGeometry(18, 2, 2); // deck width, height, thickness
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7, roughness: 0.3 });
  const leftLeaf = new THREE.Mesh(leafGeo, leafMat);
  leftLeaf.position.set(-10, 0, 0); // aligned with left pier
  leftLeaf.rotation.y = -Math.PI / 2; // horizontal
  leftLeaf.userData.isDeck = true;
  const rightLeaf = leftLeaf.clone();
  rightLeaf.position.set(10, 0, 0);
  rightLeaf.rotation.y = Math.PI / 2; // mirror
  rightLeaf.userData.isDeck = true;

  // === Counterweights ===
  const counterweightGeo = new THREE.BoxGeometry(4, 4, 8);
  const counterweightMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, metalness: 0.2, roughness: 0.8 });
  const leftCW = new THREE.Mesh(counterweightGeo, counterweightMat);
  leftCW.position.set(-10, 0, 0); // behind left pier
  leftCW.rotation.y = -Math.PI / 2;
  const rightCW = leftCW.clone();
  rightCW.position.set(10, 0, 0);
  rightCW.rotation.y = Math.PI / 2;

  // === Gear Quadrants ===
  const gearGeo = new THREE.CylinderGeometry(2, 2, 10, 16);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, metalness: 0.3, roughness: 0.7 });
  const leftGear = new THREE.Mesh(gearGeo, gearMat);
  leftGear.position.set(-10, 0, 0);
  leftGear.rotation.y = -Math.PI / 2;
  const rightGear = leftGear.clone();
  rightGear.position.set(10, 0, 0);
  rightGear.rotation.y = Math.PI / 2;

  // === Traffic Barriers ===
  const barrierGeo = new THREE.BoxGeometry(2, 0.5, 10);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7, roughness: 0.3 });
  const leftBarrier = new THREE.Mesh(barrierGeo, barrierMat);
  leftBarrier.position.set(-10, 0, 0);
  leftBarrier.rotation.y = -Math.PI / 2;
  const rightBarrier = leftBarrier.clone();
  rightBarrier.position.set(10, 0, 0);
  rightBarrier.rotation.y = Math.PI / 2;

  // === Beacons ===
  const beaconGeo = new THREE.SphereGeometry(0.2, 8, 8);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const leftBeacon = new THREE.Mesh(beaconGeo, beaconMat);
  leftBeacon.position.set(-10, 0, 0);
  const rightBeacon = leftBeacon.clone();
  rightBeacon.position.set(10, 0, 0);

  // === Assembly ===
  const deckGroup = new THREE.Group();
  deckGroup.add(leftLeaf);
  deckGroup.add(rightLeaf);
  deckGroup.position.y = 0;
  mainStructure.add(deckGroup);

  const counterweightGroup = new THREE.Group();
  counterweightGroup.add(leftCW);
  counterweightGroup.add(rightCW);
  counterweightGroup.position.y = 0;
  mainStructure.add(counterweightGroup);

  const gearGroup = new THREE.Group();
  gearGroup.add(leftGear);
  gearGroup.add(rightGear);
  gearGroup.position.y = 0;
  mainStructure.add(gearGroup);

  const barrierGroup = new THREE.Group();
  barrierGroup.add(leftBarrier);
  barrierGroup.add(rightBarrier);
  barrierGroup.position.y = 0;
  mainStructure.add(barrierGroup);

  const beaconGroup = new THREE.Group();
  beaconGroup.add(leftBeacon);
  beaconGroup.add(rightBeacon);
  beaconGroup.position.y = 0;
  mainStructure.add(beaconGroup);

  // === Register ===
  registry.deckLeaves = deckGroup;
  registry.counterweights = counterweightGroup;
  registry.gearQuadrants = gearGroup;
  registry.trafficBarriers = barrierGroup;
  registry.beacons = beaconGroup;

  // === Camera Adjustment ===
  camera.position.set(0, 20, 30);
  controls.target.set(0, 0, 0);

  return { update: () => {} };
}