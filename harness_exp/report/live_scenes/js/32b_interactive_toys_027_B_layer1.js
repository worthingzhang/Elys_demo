export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0xf0f0f0);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, 7);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure Skeleton
  const mainStructure = new THREE.Group();
  mainStructure.position.set(0, 0.5, 0);
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Box Base (checkered cube placeholder)
  const boxBase = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial({ color: 0x8B0000, roughness: 0.6, metalness: 0.1 })
  );
  boxBase.position.set(0, 0, 0);
  mainStructure.add(boxBase);
  registry.boxBase = boxBase;

  // Crank Handle Mount (brass placeholder)
  const crankMount = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xD4AF37, roughness: 0.3, metalness: 0.8 })
  );
  crankMount.position.set(1.1, 0.5, 0);
  mainStructure.add(crankMount);
  registry.crankMount = crankMount;

  // Top Lid (wooden, hinged at rear)
  const lid = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.6, metalness: 0.1 })
  );
  lid.position.set(0, 1.1, 0);
  lid.rotation.x = -Math.PI / 2;
  mainStructure.add(lid);
  registry.lid = lid;

  // Spring Anchor (chrome placeholder)
  const springAnchor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.1, 8),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.2, metalness: 0.9 })
  );
  springAnchor.position.set(0, 0.1, 0);
  mainStructure.add(springAnchor);
  registry.springAnchor = springAnchor;

  // Jester Head Base (geometric placeholder)
  const jesterHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xFF6347, roughness: 0.5, metalness: 0.3 })
  );
  jesterHead.position.set(0, 0.2, 0);
  mainStructure.add(jesterHead);
  registry.jesterHead = jesterHead;

  // Camera & Controls Setup
  camera.position.set(3, 2, 5);
  controls.target.set(0, 0.5, 0);
}