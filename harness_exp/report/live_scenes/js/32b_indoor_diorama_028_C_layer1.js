export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background and ground
  scene.background = new THREE.Color(0x333333);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 5, -3);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 20;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main structure skeleton: proofing press base, type-case cabinet, inking table
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Proofing press base (cast iron)
  const pressBase = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  pressBase.position.set(0, 0.25, 0);
  mainStructure.add(pressBase);
  registry.pressBase = pressBase;

  // Press side frames (braced)
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 1.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  frame.position.set(-1.5, 0.6, 0);
  mainStructure.add(frame);
  registry.pressFrameLeft = frame;

  const frameRight = frame.clone();
  frameRight.position.x = 1.5;
  mainStructure.add(frameRight);
  registry.pressFrameRight = frameRight;

  // Type-case cabinet (angled oak)
  const typeCase = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.5, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.7, metalness: 0.1 })
  );
  typeCase.position.set(-3, 0.75, 0);
  typeCase.rotation.y = -Math.PI / 6;
  mainStructure.add(typeCase);
  registry.typeCase = typeCase;

  // Inking table (wooden)
  const inkingTable = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.7, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.7, metalness: 0.1 })
  );
  inkingTable.position.set(3, 0.35, 0);
  mainStructure.add(inkingTable);
  registry.inkingTable = inkingTable;

  // Camera setup
  camera.position.set(2, 2, 5);
  controls.target.set(0, 0.5, 0);
}