export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Baobab crown boughs (7 twisting root-like branches with flat olive foliage pads)
  const crownGroup = new THREE.Group();
  registry.baobabCrown = crownGroup;
  registry.baobabTrunk.add(crownGroup);

  const boughs = [
    [ 2.5, 0.5, 0.0, 0.0, 0.0, 0.0 ],
    [ 1.5, 0.5, 1.5, 0.0, 0.0, 0.0 ],
    [ 0.0, 0.5, 2.5, 0.0, 0.0, 0.0 ],
    [ -1.5, 0.5, 1.5, 0.0, 0.0, 0.0 ],
    [ -2.5, 0.5, 0.0, 0.0, 0.0, 0.0 ],
    [ -1.5, 0.5, -1.5, 0.0, 0.0, 0.0 ],
    [ 0.0, 0.5, -2.5, 0.0, 0.0, 0.0 ]
  ];

  boughs.forEach(([x, y, z, rx, ry, rz]) => {
    const bough = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.1, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.7, metalness: 0.2 })
    );
    bough.position.set(x, y, z);
    bough.rotation.set(rx, ry, rz);
    crownGroup.add(bough);

    // Foliage pad at tip (flat olive disc)
    const foliage = new THREE.Mesh(
      new THREE.CircleGeometry(0.8, 16),
      new THREE.MeshStandardMaterial({ color: 0x6b8e23, roughness: 0.8, metalness: 0.1 })
    );
    foliage.position.set(0, 0.5, 0);
    bough.add(foliage);
  });

  // Savanna grass tussocks (golden dry grass, scattered)
  const grassGroup = new THREE.Group();
  registry.grassGroup = grassGroup;
  scene.add(grassGroup);

  const grassPositions = [
    [ 3, 0, 2 ], [ 4, 0, -1 ], [ 2, 0, -3 ], [ -3, 0, -2 ], [ -4, 0, 1 ], [ -2, 0, 3 ]
  ];

  grassPositions.forEach(([x, y, z]) => {
    const grass = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.8, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.8, metalness: 0.1 })
    );
    grass.position.set(x, 0.1, z);
    grass.rotation.x = Math.random() * Math.PI;
    grassGroup.add(grass);
  });

  // Bleached acacia stones (smooth, white, edging waterhole)
  const stonesGroup = new THREE.Group();
  registry.stonesGroup = stonesGroup;
  scene.add(stonesGroup);

  const stonePositions = [
    [ -6, 0, -1 ], [ -6, 0, 1 ], [ -4, 0, 2 ], [ -4, 0, -2 ]
  ];

  stonePositions.forEach(([x, y, z]) => {
    const stone = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.9, metalness: 0.1 })
    );
    stone.position.set(x, 0.1, z);
    stonesGroup.add(stone);
  });

  // Waterhole rim (clay edge, raised slightly)
  const rimGeometry = new THREE.PlaneGeometry(6.2, 4.2, 32, 32);
  const rim = new THREE.Mesh(
    rimGeometry,
    new THREE.MeshStandardMaterial({ color: 0xa0522d, roughness: 0.7, metalness: 0.1 })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.set(-5, 0.1, 0);
  scene.add(rim);
  registry.waterholeRim = rim;

  // Adjust waterhole to sit inside rim
  registry.waterhole.position.y = 0.05;
  registry.waterhole.scale.set(0.98, 0.98, 0.98);

  // UI callbacks (to be implemented in Layer 3)
  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, () => {});
  ui.addToggle('Wet / Dry Season', false, () => {});
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, () => {});
}