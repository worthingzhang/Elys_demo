export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x333344);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(10, 15, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure Skeleton
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Chassis Base (crimson)
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(8, 1.5, 3),
    new THREE.MeshStandardMaterial({ color: 0xc00000, roughness: 0.3, metalness: 0.5 })
  );
  chassis.position.set(0, 0.75, 0);
  mainStructure.add(chassis);

  // Turntable Pedestal (rear, circular)
  const turntableBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.3, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
  );
  turntableBase.position.set(0, 0.75, 3.5);
  mainStructure.add(turntableBase);
  registry.turntableBase = turntableBase;

  // Ladder Boom Base (silver truss, 3-stage nested)
  const ladderBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 1.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  ladderBase.position.set(0, 1.5, 4.5);
  mainStructure.add(ladderBase);
  registry.ladderBase = ladderBase;

  // Outrigger Stabilizers (4, horizontal beams + footpads)
  const outriggerGroup = new THREE.Group();
  mainStructure.add(outriggerGroup);
  registry.outriggers = outriggerGroup;

  const footpadMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.5, metalness: 0.3 });
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 });

  // Front-left
  const flBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2), beamMat);
  flBeam.position.set(-3, 0.5, -1.5);
  outriggerGroup.add(flBeam);
  const flFootpad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), footpadMat);
  flFootpad.position.set(-3, 0, -1.5);
  outriggerGroup.add(flFootpad);

  // Front-right
  const frBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2), beamMat);
  frBeam.position.set(3, 0.5, -1.5);
  outriggerGroup.add(frBeam);
  const frFootpad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), footpadMat);
  frFootpad.position.set(3, 0, -1.5);
  outriggerGroup.add(frFootpad);

  // Rear-left
  const rlBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2), beamMat);
  rlBeam.position.set(-3, 0.5, 1.5);
  outriggerGroup.add(rlBeam);
  const rlFootpad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), footpadMat);
  rlFootpad.position.set(-3, 0, 1.5);
  outriggerGroup.add(rlFootpad);

  // Rear-right
  const rrBeam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 2), beamMat);
  rrBeam.position.set(3, 0.5, 1.5);
  outriggerGroup.add(rrBeam);
  const rrFootpad = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 1), footpadMat);
  rrFootpad.position.set(3, 0, 1.5);
  outriggerGroup.add(rrFootpad);

  // Camera & Controls Setup
  camera.position.set(10, 5, 10);
  controls.target.set(0, 1, 0);
}