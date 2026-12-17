export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;

  // Add Takeoff Table (upturned ramp end)
  const takeoffTable = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.6, metalness: 0.4 })
  );
  takeoffTable.position.set(10, 2, 0);
  takeoffTable.rotation.x = -Math.PI / 6;
  mainStructure.add(takeoffTable);
  registry.takeoffTable = takeoffTable;

  // Add Ice-Track Grooves (parallel along chute)
  const grooveMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 0.8 });
  const grooveGeometry = new THREE.BoxGeometry(0.2, 0.5, 0.2);
  const groove1 = new THREE.Mesh(grooveGeometry, grooveMaterial);
  const groove2 = new THREE.Mesh(grooveGeometry, grooveMaterial);
  groove1.position.set(-10, 10, 0.5);
  groove2.position.set(-10, 10, -0.5);
  mainStructure.add(groove1, groove2);
  registry.groove1 = groove1;
  registry.groove2 = groove2;

  // Add Transparent Windshields (left/right edges of chute)
  const windshieldMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.5, roughness: 0.1, metalness: 0.1 });
  const windshieldGeometry = new THREE.PlaneGeometry(0.5, 1, 1, 1);
  const leftShield = new THREE.Mesh(windshieldGeometry, windshieldMaterial);
  const rightShield = new THREE.Mesh(windshieldGeometry, windshieldMaterial);
  leftShield.position.set(-10, 10, 0.75);
  rightShield.position.set(-10, 10, -0.75);
  leftShield.rotation.y = Math.PI / 2;
  rightShield.rotation.y = Math.PI / 2;
  mainStructure.add(leftShield, rightShield);
  registry.leftShield = leftShield;
  registry.rightShield = rightShield;

  // Add Start Gate Signal Bar (glowing)
  const signalBar = new THREE.Mesh(
    new THREE.BoxGeometry(3, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5 })
  );
  signalBar.position.set(-10, 10, 0);
  mainStructure.add(signalBar);
  registry.signalBar = signalBar;

  // Add Judges' Scoring Tower (timber-and-glass)
  const judgesTower = new THREE.Group();
  const towerBase = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.8, metalness: 0.2 })
  );
  towerBase.position.set(12, 0.25, -1);
  judgesTower.add(towerBase);
  const towerBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 4, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.3, metalness: 0.5 })
  );
  towerBody.position.set(12, 2.25, -1);
  judgesTower.add(towerBody);
  mainStructure.add(judgesTower);
  registry.judgesTower = judgesTower;

  // Add Distance Stripes on Apron (red/blue)
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.9, metalness: 0.1 });
  const stripeGeometry = new THREE.PlaneGeometry(1, 0.5);
  const stripe1 = new THREE.Mesh(stripeGeometry, stripeMaterial);
  stripe1.position.set(10, 0.25, -2);
  stripe1.rotation.x = -Math.PI / 2;
  stripe1.rotation.y = Math.PI / 2;
  stripe1.scale.set(1, 1, 1);
  mainStructure.add(stripe1);
  registry.stripe1 = stripe1;

  const redStripeMaterial = new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.9, metalness: 0.1 });
  const stripe2 = new THREE.Mesh(stripeGeometry, redStripeMaterial);
  stripe2.position.set(10, 0.25, -3);
  stripe2.rotation.x = -Math.PI / 2;
  stripe2.rotation.y = Math.PI / 2;
  mainStructure.add(stripe2);
  registry.stripe2 = stripe2;

  // Add Floodlight Stanchions (on apron)
  const stanchionMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.3, metalness: 0.7 });
  const stanchionGeometry = new THREE.BoxGeometry(0.2, 3, 0.2);
  const stanchion1 = new THREE.Mesh(stanchionGeometry, stanchionMaterial);
  stanchion1.position.set(10, 1.5, -4);
  mainStructure.add(stanchion1);
  registry.stanchion1 = stanchion1;

  const stanchion2 = new THREE.Mesh(stanchionGeometry, stanchionMaterial);
  stanchion2.position.set(10, 1.5, -1);
  mainStructure.add(stanchion2);
  registry.stanchion2 = stanchion2;

  // Adjust camera for better framing of new elements
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, -2);
  controls.update();
}