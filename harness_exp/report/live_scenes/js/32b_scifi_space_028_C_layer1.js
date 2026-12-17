export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background and lighting
  scene.background = new THREE.Color(0x1a1a2e);
  const ambientLight = new THREE.AmbientLight(0x222233, 0.5);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x333344, 0x111122, 0.8);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, 7);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);

  // Ground slab (ribbed concrete, y=0)
  const ground = new THREE.Group();
  const groundGeo = new THREE.PlaneGeometry(20, 20, 10, 10);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.1 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  groundMesh.userData.isGround = true;
  ground.add(groundMesh);
  scene.add(ground);
  registry.ground = ground;

  // Main structure group (thruster test stand skeleton)
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Thrust measurement cradle (triangulated steel frame)
  const cradle = new THREE.Group();
  const cradleGeo = new THREE.BoxGeometry(4, 2, 0.5);
  const cradleMat = new THREE.MeshStandardMaterial({ color: 0xe6c800, roughness: 0.4, metalness: 0.6 });
  const cradleBase = new THREE.Mesh(cradleGeo, cradleMat);
  cradleBase.position.set(0, 0.25, 0); // legs on ground
  cradle.add(cradleBase);
  mainStructure.add(cradle);
  registry.cradle = cradle;

  // Thruster engine housing (cylindrical titanium-copper)
  const thrusterHousing = new THREE.Group();
  const thrusterGeo = new THREE.CylinderGeometry(1.2, 1.2, 3, 16);
  const thrusterMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 });
  const thrusterMesh = new THREE.Mesh(thrusterGeo, thrusterMat);
  thrusterMesh.position.set(0, 0.5, 0);
  thrusterHousing.add(thrusterMesh);
  mainStructure.add(thrusterHousing);
  registry.thrusterHousing = thrusterHousing;

  // Blast deflector wall (curved slatted steel)
  const deflector = new THREE.Group();
  const deflectorGeo = new THREE.CylinderGeometry(6, 6, 2, 16, 1, true);
  const deflectorMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.7 });
  const deflectorMesh = new THREE.Mesh(deflectorGeo, deflectorMat);
  deflectorMesh.position.set(0, 0.5, 5);
  deflectorMesh.rotation.y = Math.PI;
  deflector.add(deflectorMesh);
  mainStructure.add(deflector);
  registry.deflector = deflector;

  // Xenon feed tanks (upright silver cylinders)
  const feedTanks = new THREE.Group();
  const tankGeo = new THREE.CylinderGeometry(0.5, 0.5, 3, 16);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, roughness: 0.2, metalness: 0.9 });
  const tank1 = new THREE.Mesh(tankGeo, tankMat);
  const tank2 = new THREE.Mesh(tankGeo, tankMat);
  tank1.position.set(-4, 0.5, 0);
  tank2.position.set(-4, 0.5, 2);
  feedTanks.add(tank1, tank2);
  mainStructure.add(feedTanks);
  registry.feedTanks = feedTanks;

  // Camera setup (3/4 view)
  camera.position.set(8, 4, 6);
  controls.target.set(0, 0.5, 0);
}