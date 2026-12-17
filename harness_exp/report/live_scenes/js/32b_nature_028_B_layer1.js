export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background
  scene.background = new THREE.Color(0x1a1a2e);

  // Ground: dark river-shingle and slate terrace
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x2a2a3a, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Base lighting
  const ambientLight = new THREE.HemisphereLight(0x333344, 0x111111, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main structure skeleton: split geode boulder
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Left geode half (cleaved, hollowed, facing outward)
  const leftGeode = new THREE.Mesh(
    new THREE.SphereGeometry(3, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, metalness: 0.1 })
  );
  leftGeode.position.set(-2.5, 0, 0);
  leftGeode.rotation.y = -0.3;
  leftGeode.scale.set(1, 1, 0.8); // Slightly compressed for realism
  mainStructure.add(leftGeode);
  registry.leftGeode = leftGeode;

  // Right geode half (cleaved, hollowed, facing outward)
  const rightGeode = new THREE.Mesh(
    new THREE.SphereGeometry(3, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9, metalness: 0.1 })
  );
  rightGeode.position.set(2.5, 0, 0);
  rightGeode.rotation.y = 0.3;
  rightGeode.scale.set(1, 1, 0.8);
  mainStructure.add(rightGeode);
  registry.rightGeode = rightGeode;

  // Camera setup
  camera.position.set(6, 3, 8);
  controls.target.set(0, 0.5, 0);
}