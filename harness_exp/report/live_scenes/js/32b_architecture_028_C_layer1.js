export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x87CEEB); // Sky blue
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100, 1, 1),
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
  dirLight.position.set(10, 15, 10);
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

  // Parabolic Vault Shell (simplified as a curved wall for now)
  const vaultGeometry = new THREE.CylinderGeometry(0.1, 10, 20, 64, 1, true);
  vaultGeometry.rotateX(-Math.PI / 2);
  vaultGeometry.translate(0, 10, 0);
  const vaultMaterial = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.7, metalness: 0.2 });
  const vault = new THREE.Mesh(vaultGeometry, vaultMaterial);
  vault.position.set(0, 0, 0); // Centered on ground
  mainStructure.add(vault);

  // 7 External Arch Ribs (simplified as vertical beams for now)
  const ribMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.6, metalness: 0.3 });
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 20, 0.5),
      ribMaterial
    );
    rib.position.set(i * 4 - 12, 10, 0); // Evenly spaced, centered
    mainStructure.add(rib);
  }

  // Operations Annex (flat-roofed, 2-story box)
  const annex = new THREE.Mesh(
    new THREE.BoxGeometry(8, 8, 4),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC, roughness: 0.8, metalness: 0.1 })
  );
  annex.position.set(12, 0, 0); // Attached to right flank
  mainStructure.add(annex);
  registry.annex = annex;

  // Camera & Controls Setup
  camera.position.set(20, 15, 20);
  controls.target.set(0, 5, 0);
}