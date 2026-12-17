export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const pier1 = mainStructure.children.find(c => c.position.x === -12 && c.position.y === 6 && c.position.z === 0);
  const pier2 = mainStructure.children.find(c => c.position.x === 12 && c.position.y === 6 && c.position.z === 0);
  const leafL = mainStructure.children.find(c => c.userData.isDeckLeaf && c.position.x === -10);
  const leafR = mainStructure.children.find(c => c.userData.isDeckLeaf && c.position.x === 10);
  const counterL = mainStructure.children.find(c => c.position.x === -12 && c.position.y === 3 && c.rotation.z === Math.PI / 2);
  const counterR = mainStructure.children.find(c => c.position.x === 12 && c.position.y === 3 && c.rotation.z === -Math.PI / 2);

  // Create truss deck leaves with asphalt lanes and railings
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
  const roadGeo = new THREE.PlaneGeometry(8, 2, 1, 1);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8, metalness: 0.1 });
  const roadL = new THREE.Mesh(roadGeo, roadMat);
  roadL.rotation.x = -Math.PI / 2;
  roadL.position.set(0, 1, 0);
  trussLeafGroupL.add(roadL);

  const roadR = new THREE.Mesh(roadGeo, roadMat);
  roadR.rotation.x = -Math.PI / 2;
  roadR.position.set(0, 1, 0);
  trussLeafGroupR.add(roadR);

  // Pedestrian railings (simple bars)
  const railingGeo = new THREE.BoxGeometry(0.2, 0.5, 0.2);
  const railingMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.6, metalness: 0.3 });
  for (let i = -4; i <= 4; i += 2) {
    const railL = new THREE.Mesh(railingGeo, railingMat);
    railL.position.set(i, 1.25, -1.5);
    trussLeafGroupL.add(railL);
    const railR = new THREE.Mesh(railingGeo, railingMat);
    railR.position.set(i, 1.25, 1.5);
    trussLeafGroupR.add(railR);
  }

  // Attach truss leaves to piers (hinged at pier base)
  trussLeafGroupL.position.set(-10, 1, 0);
  trussLeafGroupL.rotation.z = Math.PI / 2;
  trussLeafGroupL.userData.isDeckLeaf = true;
  mainStructure.add(trussLeafGroupL);
  registry.trussLeafL = trussLeafGroupL;

  trussLeafGroupR.position.set(10, 1, 0);
  trussLeafGroupR.rotation.z = -Math.PI / 2;
  trussLeafGroupR.userData.isDeckLeaf = true;
  mainStructure.add(trussLeafGroupR);
  registry.trussLeafR = trussLeafGroupR;

  // Gear quadrant sectors (curved toothed racks)
  const gearGeo = new THREE.CylinderGeometry(1, 1, 0.5, 32);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.4, metalness: 0.6 });
  const gearL = new THREE.Mesh(gearGeo, gearMat);
  gearL.position.set(-12, 3, 0);
  gearL.rotation.z = Math.PI / 2;
  gearL.rotation.x = Math.PI / 2;
  gearL.scale.set(1, 1, 0.5);
  mainStructure.add(gearL);
  registry.gearL = gearL;

  const gearR = new THREE.Mesh(gearGeo, gearMat);
  gearR.position.set(12, 3, 0);
  gearR.rotation.z = -Math.PI / 2;
  gearR.rotation.x = Math.PI / 2;
  gearR.scale.set(1, 1, 0.5);
  mainStructure.add(gearR);
  registry.gearR = gearR;

  // Traffic barrier gates (red-white striped)
  const barrierGeo = new THREE.BoxGeometry(1, 2, 0.5);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.3 });
  const barrierStripes = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.6, metalness: 0.3 });
  const barrierL = new THREE.Mesh(barrierGeo, barrierMat);
  barrierL.position.set(-10, 1, 0);
  barrierL.rotation.z = Math.PI / 2;
  barrierL.scale.set(1, 1, 0.5);
  mainStructure.add(barrierL);
  registry.barrierL = barrierL;

  const barrierR = new THREE.Mesh(barrierGeo, barrierMat);
  barrierR.position.set(10, 1, 0);
  barrierR.rotation.z = -Math.PI / 2;
  barrierR.scale.set(1, 1, 0.5);
  mainStructure.add(barrierR);
  registry.barrierR = barrierR;

  // Add striped pattern via material override (simplified)
  barrierL.material = barrierStripes;
  barrierR.material = barrierStripes;

  // Warning beacons (glowing red)
  const beaconGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5 });
  const beaconL = new THREE.Mesh(beaconGeo, beaconMat);
  beaconL.position.set(-10, 2.5, 0);
  beaconL.rotation.z = Math.PI / 2;
  mainStructure.add(beaconL);
  registry.beaconL = beaconL;

  const beaconR = new THREE.Mesh(beaconGeo, beaconMat);
  beaconR.position.set(10, 2.5, 0);
  beaconR.rotation.z = -Math.PI / 2;
  mainStructure.add(beaconR);
  registry.beaconR = beaconR;

  // Adjust camera for better view
  camera.position.set(25, 15, 25);
  controls.target.set(0, 6, 0);
}