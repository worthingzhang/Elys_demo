export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Base Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x101010, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 20;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure Skeleton
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Pool Table Base (slate + legs)
  const tableBase = new THREE.Mesh(
    new THREE.BoxGeometry(3, 0.1, 6),
    new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6, metalness: 0.3 })
  );
  tableBase.position.set(0, 0.05, 0);
  mainStructure.add(tableBase);

  // Table Legs (4 turned tapered legs)
  const legGeometry = new THREE.CylinderGeometry(0.2, 0.1, 1, 16);
  const legMaterial = new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 });
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Mesh(legGeometry, legMaterial);
    const x = i % 2 === 0 ? -1.4 : 1.4;
    const z = i < 2 ? -2.8 : 2.8;
    leg.position.set(x, 0.5, z);
    mainStructure.add(leg);
    legs.push(leg);
  }

  // Wall Cue Rack (mahogany frame)
  const rackFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 })
  );
  rackFrame.position.set(3.5, 1, 0);
  mainStructure.add(rackFrame);
  registry.cueRackFrame = rackFrame;

  // Suspended Lamp Rod (brass)
  const lampRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xc0a060, roughness: 0.4, metalness: 0.8 })
  );
  lampRod.position.set(0, 2, 0);
  mainStructure.add(lampRod);
  registry.lampRod = lampRod;

  // Camera & Controls Setup
  camera.position.set(5, 3, 7);
  controls.target.set(0, 0.5, 0);
}