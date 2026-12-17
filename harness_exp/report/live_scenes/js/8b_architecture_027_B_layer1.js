export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x87CEEB); // Harbor twilight sky
  const ground = new THREE.Group();
  ground.userData.isGround = true;
  ground.position.y = 0;
  const groundGeo = new THREE.PlaneGeometry(100, 100);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.2, roughness: 0.4 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  ground.add(groundMesh);
  scene.add(ground);

  // Base lighting
  const ambient = new THREE.HemisphereLight(0x404040, 0x606060, 1.5);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xffcc00, 1.2);
  dirLight.position.set(10, 20, 15);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5; dirLight.shadow.camera.far = 100;
  dirLight.shadow.camera.left = -50; dirLight.shadow.camera.right = 50;
  dirLight.shadow.camera.top = 50; dirLight.shadow.camera.bottom = -50;
  scene.add(dirLight);

  // Main structure base (granite podium + steps)
  const podium = new THREE.Group();
  podium.position.y = 0;
  const podiumGeo = new THREE.BoxGeometry(40, 10, 60);
  const podiumMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.6 });
  const podiumMesh = new THREE.Mesh(podiumGeo, podiumMat);
  podium.add(podiumMesh);
  registry.podium = podium;

  // Two-tier stepped podium
  const tier1 = new THREE.Group();
  tier1.position.y = 0;
  tier1.scale.set(1, 0.5, 1);
  tier1.position.z = 20;
  const tier1Geo = new THREE.BoxGeometry(40, 5, 60);
  const tier1Mat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.6 });
  const tier1Mesh = new THREE.Mesh(tier1Geo, tier1Mat);
  tier1.add(tier1Mesh);
  podium.add(tier1);

  // Staircase to y=0
  const stairs = new THREE.Group();
  stairs.position.y = 0;
  const stairGeo = new THREE.BoxGeometry(2, 0.5, 10);
  const stairMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.6 });
  const stairMesh = new THREE.Mesh(stairGeo, stairMat);
  stairMesh.position.z = -20;
  stairs.add(stairMesh);
  podium.add(stairs);

  // Harbor apron (water)
  const water = new THREE.Group();
  water.position.y = 0;
  const waterGeo = new THREE.PlaneGeometry(100, 100);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1E90FF, transparent: true, opacity: 0.8, metalness: 0.1, roughness: 0.8 });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  water.add(waterMesh);
  scene.add(water);

  // Bollard lights placeholder
  const lights = new THREE.Group();
  lights.position.y = 0;
  registry.lights = lights;
  scene.add(lights);

  // Camera setup
  camera.position.set(25, 25, 50);
  controls.target.set(0, 0, 0);

  // Register all major groups
  registry.ground = ground;
  registry.mainStructure = podium;
  registry.water = water;
  registry.lights = lights;

  return { update: () => {} };
}