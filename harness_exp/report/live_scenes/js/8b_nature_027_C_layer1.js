export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x800000); // Deep red-ochre sky base
  const ground = new THREE.Group();
  ground.userData.isGround = true;
  ground.position.y = 0;
  const earthPad = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xD2691E, metalness: 0.1, roughness: 0.8 })
  );
  earthPad.rotation.x = -Math.PI / 2;
  ground.add(earthPad);
  scene.add(ground);
  registry.ground = ground;

  // Waterhole rim (oval clay)
  const waterholeRim = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.2, roughness: 0.9 })
  );
  waterholeRim.rotation.x = -Math.PI / 2;
  waterholeRim.position.set(0, 0, -10);
  ground.add(waterholeRim);

  // Granite kopje boulders cluster
  const kopje = new THREE.Group();
  kopje.position.y = 0;
  const boulderGeo = new THREE.SphereGeometry(5, 16, 16);
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(boulderGeo, boulderMat);
    b.position.set(
      (i % 3 - 1) * 8,
      0,
      Math.sin(i * Math.PI / 3) * 6
    );
    b.rotation.x = Math.random() * Math.PI;
    kopje.add(b);
  }
  ground.add(kopje);
  registry.kopje = kopje;

  // Baobab trunk base
  const trunk = new THREE.Group();
  trunk.position.y = 0;
  const trunkGeo = new THREE.CylinderGeometry(3, 1.5, 12, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.2, roughness: 0.9 });
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.rotation.x = -Math.PI / 2;
  trunk.add(trunkMesh);
  registry.trunk = trunk;

  // Flared buttress roots gripping kopje
  for (let i = 0; i < 4; i++) {
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.3, 2, 8),
      new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.8 })
    );
    root.position.set(
      Math.cos(i * Math.PI / 2) * 2,
      0,
      Math.sin(i * Math.PI / 2) * 2
    );
    root.rotation.x = -Math.PI / 2;
    trunk.add(root);
  }

  // Crown boughs (7 sculptural branches)
  const crown = new THREE.Group();
  crown.position.y = 12;
  for (let i = 0; i < 7; i++) {
    const bough = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.2, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
    );
    bough.rotation.z = Math.PI / 2 + (i * Math.PI * 2) / 7;
    bough.position.set(
      Math.cos(i * Math.PI * 2 / 7) * 4,
      0,
      Math.sin(i * Math.PI * 2 / 7) * 4
    );
    crown.add(bough);
  }
  trunk.add(crown);
  registry.crown = crown;

  // Grass tussocks (3 scattered)
  const tussocks = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const grass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.3, 3, 8),
      new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.9 })
    );
    grass.position.set(
      (i - 1) * 10,
      0,
      0
    );
    tussocks.add(grass);
  }
  ground.add(tussocks);
  registry.tussocks = tussocks;

  // Acacia stones (3 smooth bleached)
  const stones = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const stone = new THREE.Mesh(
      new THREE.SphereGeometry(1, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xF5F5F5, metalness: 0.8, roughness: 0.2 })
    );
    stone.position.set(
      (i - 1) * 8,
      0,
      0
    );
    stones.add(stone);
  }
  ground.add(stones);
  registry.stones = stones;

  // Lights
  const ambient = new THREE.HemisphereLight(0x404040, 0x808080, 1);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xFFA500, 1);
  dirLight.position.set(0, 10, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);
  registry.lights = { ambient, dirLight };

  // Camera & controls
  camera.position.set(0, 15, 25);
  controls.target.set(0, 0, 0);
  registry.camera = camera;

  // UI callbacks (Stage 3)
  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, (val) => {
    dirLight.position.set(0, val, 10);
  });
  ui.addToggle('Wet / Dry Season', false, (val) => {
    // Stage 3 handles material color switch
  });
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (val) => {
    // Stage 3 handles crown foliage scaling
  });

  return { update: () => {} };
}