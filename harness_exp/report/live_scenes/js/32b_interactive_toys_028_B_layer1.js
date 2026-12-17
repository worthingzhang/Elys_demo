export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.1 })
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
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 15;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure Skeleton
  const mainStructure = new THREE.Group();
  mainStructure.position.set(0, 0.5, 0); // Centered on ground
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Electromagnet Base (stepped gunmetal cylinder)
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 0.3, 32),
    new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.3, metalness: 0.7 })
  );
  base.position.y = 0.15;
  mainStructure.add(base);

  // Copper Coil (wound cylinder)
  const coil = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.8, 32),
    new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.2, metalness: 0.9 })
  );
  coil.position.y = 0.55;
  mainStructure.add(coil);

  // Porcelain Dish (shallow wide curved bowl)
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.0, 0.2, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1 })
  );
  dish.position.y = 0.95;
  dish.rotation.x = Math.PI / 2;
  mainStructure.add(dish);

  // Analog Gauge Housing (front-facing circular bezel)
  const gaugeHousing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.3, metalness: 0.7 })
  );
  gaugeHousing.position.set(-0.8, 0.7, 0);
  mainStructure.add(gaugeHousing);

  // Camera & Controls Setup
  camera.position.set(2.5, 1.5, 3.0);
  controls.target.set(0, 0.5, 0);
}