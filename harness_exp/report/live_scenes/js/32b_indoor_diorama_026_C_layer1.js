export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 })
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
  dirLight.position.set(5, 10, 5);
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

  // Barber Chair Base (circular chrome pedestal)
  const chairBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.2, metalness: 0.8 })
  );
  chairBase.position.set(0, 0.1, 0);
  mainStructure.add(chairBase);

  // Vanity Counter (marble top, plinth base)
  const vanityTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.1, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.1 })
  );
  vanityTop.position.set(2.5, 0.1, 0);
  mainStructure.add(vanityTop);

  const vanityPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.3, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6 })
  );
  vanityPlinth.position.set(2.5, -0.1, 0);
  mainStructure.add(vanityPlinth);

  // Barber Pole (cylindrical base)
  const poleBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 2.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 })
  );
  poleBase.position.set(-2.5, 0.1, 0);
  mainStructure.add(poleBase);

  // Grooming Cart (two-tier base)
  const cartBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.3, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 })
  );
  cartBase.position.set(-1.5, 0.1, 0);
  mainStructure.add(cartBase);

  // Wall Wainscoting (back wall)
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 3),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 })
  );
  wall.rotation.y = Math.PI / 2;
  wall.position.set(0, 1.5, -3);
  mainStructure.add(wall);

  // Camera & Controls Setup
  camera.position.set(3, 2, 5);
  controls.target.set(0, 0.5, 0);
}