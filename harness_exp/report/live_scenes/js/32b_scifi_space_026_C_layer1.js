export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x1a2a6c);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x0a1a3a, roughness: 0.2, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0x88aaff, 0x000000, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(10, 20, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure: Octagonal Stepped Base
  const baseGroup = new THREE.Group();
  baseGroup.position.y = 0;
  registry.mainStructure = baseGroup;

  // Base Plate (Octagon)
  const octagonGeo = new THREE.OctahedronGeometry(10, 0);
  const basePlate = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.3 })
  );
  basePlate.rotation.x = -Math.PI / 2;
  basePlate.position.y = 0.1;
  baseGroup.add(basePlate);

  // Four Inclined Buttress Arches (Symmetric 90°)
  const archGroup = new THREE.Group();
  const archGeo = new THREE.BoxGeometry(0.5, 5, 0.5);
  const archMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(
      Math.cos(i * Math.PI / 2) * 8,
      2.5,
      Math.sin(i * Math.PI / 2) * 8
    );
    arch.rotation.z = i * Math.PI / 2;
    arch.rotation.x = -Math.PI / 6; // Incline inward
    archGroup.add(arch);
  }
  baseGroup.add(archGroup);

  // Central Tether Well (Placeholder)
  const tetherWell = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8 })
  );
  tetherWell.position.y = 5;
  baseGroup.add(tetherWell);

  // Camera & Controls Setup
  camera.position.set(15, 10, 15);
  controls.target.set(0, 5, 0);
  scene.add(baseGroup);
}