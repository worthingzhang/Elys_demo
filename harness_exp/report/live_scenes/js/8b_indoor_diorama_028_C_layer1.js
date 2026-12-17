export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x87CEEB); // Sky blue backdrop
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x8B7D6B, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;

  // Heavy cast-iron press frame (left/right)
  const pressFrame = new THREE.BoxGeometry(1.2, 0.8, 0.4);
  const pressMat = new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9, roughness: 0.2 });
  const pressLeft = new THREE.Mesh(pressFrame, pressMat);
  pressLeft.position.set(-1.5, 0, 0);
  const pressRight = new THREE.Mesh(pressFrame, pressMat);
  pressRight.position.set(1.5, 0, 0);
  mainStructure.add(pressLeft);
  mainStructure.add(pressRight);

  // Press bed rails (top)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4B4B4B, metalness: 0.9 });
  const railGeo = new THREE.BoxGeometry(3, 0.1, 0.1);
  const railLeft = new THREE.Mesh(railGeo, railMat);
  railLeft.position.set(0, 0.4, 0);
  const railRight = new THREE.Mesh(railGeo, railMat);
  railRight.position.set(0, 0.4, 0);
  mainStructure.add(railLeft);
  mainStructure.add(railRight);

  // Type-case cabinet (angled oak)
  const cabinet = new THREE.Group();
  cabinet.position.set(0, 0, -2.5);
  cabinet.rotation.y = -Math.PI / 6;
  const cabinetGeo = new THREE.BoxGeometry(2, 1.5, 1.5);
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.6 });
  const cabinetMesh = new THREE.Mesh(cabinetGeo, cabinetMat);
  cabinet.add(cabinetMesh);
  mainStructure.add(cabinet);

  // Inking slab table (side)
  const table = new THREE.Group();
  table.position.set(2.5, 0, 0);
  const tableGeo = new THREE.BoxGeometry(1.2, 0.6, 1.2);
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.6 });
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  table.add(tableMesh);
  mainStructure.add(table);

  scene.add(mainStructure);
  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.lights = new THREE.Group();

  // Lighting
  const ambient = new THREE.HemisphereLight(0x87CEEB, 0x202020, 0.6);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0x4B4B4B, 1);
  dirLight.position.set(0, 3, 2);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5; dirLight.shadow.camera.far = 10;
  dirLight.shadow.camera.left = -5; dirLight.shadow.camera.right = 5;
  dirLight.shadow.camera.top = 5; dirLight.shadow.camera.bottom = -5;
  registry.lights.add(dirLight);
  scene.add(registry.lights);

  camera.position.set(0, 2.5, 5);
  controls.target.set(0, 0.5, 0);
  registry.camera = camera;

  return { update: () => {} };
}