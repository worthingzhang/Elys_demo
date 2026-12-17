export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground, operationsAnnex } = registry;
  const { sun } = registry.lights;

  // Tarmac apron with yellow taxiway
  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x323232, metalness: 0.3, roughness: 0.8 })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.y = 0;
  tarmac.position.z = 0;
  tarmac.userData.isGround = true;
  scene.add(tarmac);

  // Yellow taxiway centerline
  const taxiway = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 1, 100),
    new THREE.MeshStandardMaterial({ color: 0xFFD700, transparent: true, opacity: 0.8 })
  );
  taxiway.rotation.x = -Math.PI / 2;
  taxiway.position.y = 0;
  taxiway.position.z = 0;
  taxiway.position.x = 0;
  taxiway.position.z = 0;
  scene.add(taxiway);

  // Hangar doors (4 segmented steel leaves)
  const doorLeaves = [];
  const doorWidth = 5;
  const doorHeight = 2;
  const doorDepth = 0.5;
  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, doorDepth),
      new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.7, roughness: 0.6 })
    );
    leaf.position.y = 0;
    leaf.position.z = 0;
    leaf.position.x = i * 2.5 - 1.25; // Centered
    leaf.rotation.x = -Math.PI / 2;
    leaf.userData.isDoor = true;
    doorLeaves.push(leaf);
    scene.add(leaf);
  }

  // Operations annex (2-story glass facade)
  const annexWall = new THREE.Mesh(
    new THREE.BoxGeometry(10, 10, 5),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.6 })
  );
  annexWall.position.y = 0;
  annexWall.position.z = 30;
  annexWall.position.x = 0;
  annexWall.rotation.x = -Math.PI / 2;
  operationsAnnex.add(annexWall);

  // Twin roof beacon masts
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x8B0000 })
  );
  beacon.position.y = 10;
  beacon.position.z = 30;
  beacon.position.x = 0;
  beacon.rotation.x = -Math.PI / 2;
  scene.add(beacon);

  // Aircraft (stylized twin-engine)
  const aircraft = new THREE.Mesh(
    new THREE.BoxGeometry(4, 2, 2),
    new THREE.MeshStandardMaterial({ color: 0x800000 })
  );
  aircraft.position.y = 0;
  aircraft.position.z = 0;
  aircraft.position.x = 0;
  scene.add(aircraft);

  // Register new components
  registry.tarmac = tarmac;
  registry.doorLeaves = doorLeaves;
  registry.operationsAnnex = operationsAnnex;
  registry.beacon = beacon;
  registry.aircraft = aircraft;

  // Camera framing tweak for hero view
  camera.position.set(0, 30, 50);
  controls.target.set(0, 0, 0);

  // UI Controls
  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, (val) => {
    doorLeaves.forEach(leaf => {
      leaf.position.x = (val - 50) * 0.05;
    });
  });

  ui.addToggle('Interior Bay Lights', true, (val) => {
    const lights = scene.children.filter(c => c.type === 'Light');
    lights.forEach(l => l.visible = val);
  });

  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, (val) => {
    registry.aircraft.position.x = val;
  });

  return { update: () => {} };
}