export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const pier1 = mainStructure.children.find(c => c.position.x === -12 && c.position.y === 6 && c.position.z === 0);
  const pier2 = mainStructure.children.find(c => c.position.x === 12 && c.position.y === 6 && c.position.z === 0);
  const leafL = mainStructure.children.find(c => c.userData.isDeckLeaf && c.position.x === -10);
  const leafR = mainStructure.children.find(c => c.userData.isDeckLeaf && c.position.x === 10);
  const counterL = mainStructure.children.find(c => c.position.x === -12 && c.position.y === 3 && c.rotation.z === Math.PI / 2);
  const counterR = mainStructure.children.find(c => c.position.x === 12 && c.position.y === 3 && c.rotation.z === -Math.PI / 2);

  // Fix deck leaf orientation: rotate to horizontal (closed position)
  leafL.rotation.z = 0;
  leafR.rotation.z = 0;
  leafL.position.x = -10;
  leafR.position.x = 10;

  // Create truss deck leaves with asphalt road and railings
  const trussLeafGroupL = new THREE.Group();
  const trussLeafGroupR = new THREE.Group();

  // Steel Pratt truss structure (simplified)
  const trussGeo = new THREE.BoxGeometry(10, 2, 3);
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.7 });
  const trussL = new THREE.Mesh(trussGeo, trussMat);
  trussL.position.set(0, 1, 0);
  trussLeafGroupL.add(trussL);

  const trussR = new THREE.Mesh(trussGeo, trussMat);
  trussR.position.set(0, 1, 0);
  trussLeafGroupR.add(trussR);

  // Asphalt roadway lanes
  const roadGeo = new THREE.PlaneGeometry(9, 1.8, 1, 1);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9, metalness: 0.1 });
  const roadL = new THREE.Mesh(roadGeo, roadMat);
  roadL.rotation.x = -Math.PI / 2;
  roadL.position.set(0, 1.4, 0);
  trussLeafGroupL.add(roadL);

  const roadR = new THREE.Mesh(roadGeo, roadMat);
  roadR.rotation.x = -Math.PI / 2;
  roadR.position.set(0, 1.4, 0);
  trussLeafGroupR.add(roadR);

  // Pedestrian railings (simple bars)
  const railingGeo = new THREE.BoxGeometry(0.2, 0.8, 0.2);
  const railingMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.6, metalness: 0.3 });
  for (let i = -4; i <= 4; i += 2) {
    const railL = new THREE.Mesh(railingGeo, railingMat);
    railL.position.set(i, 1.4, 1.5);
    trussLeafGroupL.add(railL);
    const railR = new THREE.Mesh(railingGeo, railingMat);
    railR.position.set(i, 1.4, -1.5);
    trussLeafGroupR.add(railR);
  }

  // Attach truss groups to main structure
  trussLeafGroupL.position.set(-10, 1, 0);
  trussLeafGroupR.position.set(10, 1, 0);
  mainStructure.add(trussLeafGroupL);
  mainStructure.add(trussLeafGroupR);
  registry.trussLeafGroupL = trussLeafGroupL;
  registry.trussLeafGroupR = trussLeafGroupR;

  // Counterweight blocks: adjust to sit behind piers, tucked into recesses
  counterL.position.set(-12, 3, 0);
  counterL.rotation.z = 0;
  counterR.position.set(12, 3, 0);
  counterR.rotation.z = 0;

  // Create gear quadrant racks (curved toothed sectors)
  const gearGeo = new THREE.CylinderGeometry(1.5, 1.5, 0.5, 32);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.6 });
  const gearL = new THREE.Mesh(gearGeo, gearMat);
  gearL.rotation.x = Math.PI / 2;
  gearL.position.set(-12, 3, 0);
  gearL.rotation.z = Math.PI / 2;
  mainStructure.add(gearL);

  const gearR = new THREE.Mesh(gearGeo, gearMat);
  gearR.rotation.x = Math.PI / 2;
  gearR.position.set(12, 3, 0);
  gearR.rotation.z = -Math.PI / 2;
  mainStructure.add(gearR);
  registry.gearL = gearL;
  registry.gearR = gearR;

  // Traffic barrier arms (red/white striped)
  const barrierGeo = new THREE.BoxGeometry(5, 0.5, 0.5);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.2 });
  const barrierStripes = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.7, metalness: 0.2 });
  const barrierL = new THREE.Mesh(barrierGeo, barrierMat);
  barrierL.position.set(-10, 0.5, 0);
  barrierL.rotation.z = Math.PI / 2;
  mainStructure.add(barrierL);

  const barrierR = new THREE.Mesh(barrierGeo, barrierMat);
  barrierR.position.set(10, 0.5, 0);
  barrierR.rotation.z = -Math.PI / 2;
  mainStructure.add(barrierR);

  // Add stripes via texture (simplified: use material array for alternating)
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.7, metalness: 0.2 });
  const stripeGeo = new THREE.BoxGeometry(1, 0.5, 0.5);
  for (let i = 0; i < 5; i++) {
    const stripeL = new THREE.Mesh(stripeGeo, stripeMat);
    stripeL.position.set(-10 + i * 1.2, 0.5, 0);
    stripeL.rotation.z = Math.PI / 2;
    mainStructure.add(stripeL);
    const stripeR = new THREE.Mesh(stripeGeo, stripeMat);
    stripeR.position.set(10 - i * 1.2, 0.5, 0);
    stripeR.rotation.z = -Math.PI / 2;
    mainStructure.add(stripeR);
  }

  // Warning beacons (glowing red)
  const beaconGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 2 });
  const beaconL = new THREE.Mesh(beaconGeo, beaconMat);
  beaconL.position.set(-10, 2, 0);
  mainStructure.add(beaconL);
  const beaconR = new THREE.Mesh(beaconGeo, beaconMat);
  beaconR.position.set(10, 2, 0);
  mainStructure.add(beaconR);
  registry.beaconL = beaconL;
  registry.beaconR = beaconR;

  // Adjust camera for better 3/4 view
  camera.position.set(15, 12, 15);
  controls.target.set(0, 6, 0);
}