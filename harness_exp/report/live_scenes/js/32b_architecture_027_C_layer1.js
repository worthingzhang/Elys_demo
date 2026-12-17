export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & ground
  scene.background = new THREE.Color(0x2a3b5f);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0x808080, 0x404040, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xd0c0a0, 1.2);
  dirLight.position.set(10, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main structure skeleton
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Two-tier granite podium (base + upper terrace)
  const podiumBase = new THREE.Mesh(
    new THREE.BoxGeometry(20, 1, 10, 1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.7, metalness: 0.1 })
  );
  podiumBase.position.set(0, 0.5, 0);
  mainStructure.add(podiumBase);

  const podiumUpper = new THREE.Mesh(
    new THREE.BoxGeometry(16, 1, 8, 1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x6a6a6a, roughness: 0.7, metalness: 0.1 })
  );
  podiumUpper.position.set(0, 1.5, 0);
  mainStructure.add(podiumUpper);

  // Ceremonial front steps (descending to y=0)
  const steps = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.5, 1, 1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x5a5a5a, roughness: 0.7, metalness: 0.1 })
    );
    step.position.set(0, 0.5 + i * 0.5, -5 + i * 1.5);
    steps.add(step);
  }
  mainStructure.add(steps);

  // Sail shell springing ribs (concrete bases for shells)
  const shellRibs = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 2, 1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.6, metalness: 0.2 })
    );
    rib.position.set(-2 + i * 4, 2, 0);
    shellRibs.add(rib);
  }
  mainStructure.add(shellRibs);

  // Harbor promenade apron (dark reflective water border)
  const promenade = new THREE.Mesh(
    new THREE.PlaneGeometry(25, 2, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.1, metalness: 0.8 })
  );
  promenade.rotation.x = -Math.PI / 2;
  promenade.position.set(0, 0, -10);
  scene.add(promenade);
  registry.promenade = promenade;

  // Camera & controls setup
  camera.position.set(15, 10, 15);
  controls.target.set(0, 2, 0);
}