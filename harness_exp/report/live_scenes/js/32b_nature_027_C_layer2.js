export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Adjust baobab crown base to sit flush on trunk apex
  registry.baobabCrownBase.position.y = 10.25; // Align with trunk top
  registry.baobabCrownBase.scale.set(1.2, 0.5, 1.2); // Flatten for root-like flare

  // Add 7 sculptural crown boughs (root-like branches) from crown base
  const boughGroup = new THREE.Group();
  registry.baobabCrownBase.add(boughGroup);
  registry.baobabBoughs = boughGroup;

  const boughRadius = 0.8;
  const boughLength = 4;
  const boughMaterial = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.7, metalness: 0.2 });

  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    const bough = new THREE.Mesh(
      new THREE.CylinderGeometry(boughRadius, boughRadius, boughLength, 8),
      boughMaterial
    );
    bough.position.set(
      Math.cos(angle) * 2.5,
      0.25,
      Math.sin(angle) * 2.5
    );
    bough.rotation.x = -Math.PI / 2;
    bough.rotation.z = angle;
    boughGroup.add(bough);
  }

  // Add flat olive foliage pads at bough tips
  const foliageGroup = new THREE.Group();
  registry.baobabFoliage = foliageGroup;
  boughGroup.add(foliageGroup);

  const foliageMaterial = new THREE.MeshStandardMaterial({ color: 0x6b8e23, roughness: 0.8, metalness: 0.1 });

  for (let i = 0; i < 7; i++) {
    const angle = (i * Math.PI * 2) / 7;
    const foliage = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2, 8, 8),
      foliageMaterial
    );
    foliage.rotation.x = -Math.PI / 2;
    foliage.position.set(
      Math.cos(angle) * 2.5 + Math.cos(angle) * 4,
      0.25 + 4,
      Math.sin(angle) * 2.5 + Math.sin(angle) * 4
    );
    foliageGroup.add(foliage);
  }

  // Refine waterhole: add clay rim and make it recessed
  const waterholeRim = new THREE.Mesh(
    new THREE.PlaneGeometry(6.5, 4.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.7, metalness: 0.1 })
  );
  waterholeRim.rotation.x = -Math.PI / 2;
  waterholeRim.position.set(-5, -0.1, 0); // Slightly below ground
  scene.add(waterholeRim);
  registry.waterholeRim = waterholeRim;

  // Add reflective water surface inside rim
  const waterSurface = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 3.5, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.2, metalness: 0.5, transparent: true, opacity: 0.8 })
  );
  waterSurface.rotation.x = -Math.PI / 2;
  waterSurface.position.set(-5, -0.2, 0);
  scene.add(waterSurface);
  registry.waterSurface = waterSurface;

  // Add dry grass tussocks (3-5 scattered)
  const grassMaterial = new THREE.MeshStandardMaterial({ color: 0xd4b05c, roughness: 0.8, metalness: 0.1 });
  const grassGeometry = new THREE.ConeGeometry(0.5, 1.2, 8);

  const tussocks = new THREE.Group();
  registry.tussocks = tussocks;
  scene.add(tussocks);

  const positions = [
    [-3, 0, -2], [-4, 0, 1], [-2, 0, 3], [-6, 0, -1], [-7, 0, 2]
  ];
  positions.forEach(pos => {
    const tussock = new THREE.Mesh(grassGeometry, grassMaterial);
    tussock.position.set(pos[0], 0.1, pos[1]);
    tussock.rotation.x = Math.random() * Math.PI;
    tussock.rotation.z = Math.random() * Math.PI;
    tussock.scale.set(0.8, 1, 0.8);
    tussocks.add(tussock);
  });

  // Add bleached acacia stones (3 smooth stones edging waterhole)
  const stoneMaterial = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.9, metalness: 0.1 });
  const stoneGeometry = new THREE.SphereGeometry(0.8, 16, 16);

  const stones = new THREE.Group();
  registry.stones = stones;
  scene.add(stones);

  const stonePositions = [
    [-4.5, 0, -0.5], [-5.5, 0, 0.5], [-4.5, 0, 1.5]
  ];
  stonePositions.forEach(pos => {
    const stone = new THREE.Mesh(stoneGeometry, stoneMaterial);
    stone.position.set(pos[0], 0.1, pos[1]);
    stone.rotation.x = Math.random() * Math.PI;
    stone.rotation.z = Math.random() * Math.PI;
    stones.add(stone);
  });

  // Adjust camera for better framing
  camera.position.set(15, 12, 15);
  controls.target.set(0, 5, 0);
  controls.update();
}