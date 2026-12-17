export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background
  scene.background = new THREE.Color(0x87ceeb); // Sky blue

  // Ground slab
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.0);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main structure skeleton: hexagonal salt-pan grid
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Hexagonal grid base (19 cells: 3x3 center + 6 outer + 3 corners)
  const hexRadius = 1.5;
  const hexHeight = 0.1;
  const hexWallThickness = 0.05;
  const hexGeometry = new THREE.ExtrudeGeometry(
    new THREE.Shape([
      [0, 0],
      [hexRadius, 0],
      [hexRadius * 0.5, hexRadius * Math.sqrt(3) / 2],
      [-hexRadius * 0.5, hexRadius * Math.sqrt(3) / 2],
      [-hexRadius, 0],
      [-hexRadius * 0.5, -hexRadius * Math.sqrt(3) / 2],
      [hexRadius * 0.5, -hexRadius * Math.sqrt(3) / 2],
      [0, 0]
    ]),
    { depth: hexHeight, bevelEnabled: false }
  );

  const hexMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 });
  const hexMesh = new THREE.Mesh(hexGeometry, hexMaterial);
  hexMesh.position.y = hexHeight / 2;
  mainStructure.add(hexMesh);

  // Add 3 conical salt mounds (stepped, faceted)
  const coneGroup = new THREE.Group();
  mainStructure.add(coneGroup);
  registry.coneGroup = coneGroup;

  const coneGeometry = new THREE.ConeGeometry(1.2, 2.5, 12);
  const coneMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05 });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(coneGeometry, coneMaterial);
    cone.position.set(-4 + i * 3, 0, 0);
    coneGroup.add(cone);
  }

  // Survey stakes (simple cylinders)
  const stakeGroup = new THREE.Group();
  mainStructure.add(stakeGroup);
  registry.stakeGroup = stakeGroup;

  const stakeGeometry = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
  const stakeMaterial = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8, metalness: 0.2 });
  const stake1 = new THREE.Mesh(stakeGeometry, stakeMaterial);
  stake1.position.set(-5.5, 0, 0);
  const stake2 = new THREE.Mesh(stakeGeometry, stakeMaterial);
  stake2.position.set(-2.5, 0, 0);
  stakeGroup.add(stake1, stake2);

  // Shovel (simplified: blade + handle)
  const shovelGroup = new THREE.Group();
  mainStructure.add(shovelGroup);
  registry.shovelGroup = shovelGroup;

  const bladeGeometry = new THREE.BoxGeometry(0.3, 0.05, 0.1, 1, 1, 1);
  const bladeMaterial = new THREE.MeshStandardMaterial({ color: 0x553322, roughness: 0.7, metalness: 0.1 });
  const blade = new THREE.Mesh(bladeGeometry, bladeMaterial);
  blade.position.set(-3.5, 0, 0.5);
  blade.rotation.z = Math.PI / 4;
  shovelGroup.add(blade);

  const handleGeometry = new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8);
  const handleMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.8, metalness: 0.1 });
  const handle = new THREE.Mesh(handleGeometry, handleMaterial);
  handle.position.set(-3.5, 0.6, 0.5);
  handle.rotation.z = Math.PI / 4;
  shovelGroup.add(handle);

  // Camera and controls setup
  camera.position.set(5, 3, 8);
  controls.target.set(0, 0.5, 0);
}