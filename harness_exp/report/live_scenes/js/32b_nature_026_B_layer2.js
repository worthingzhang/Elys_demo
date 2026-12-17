export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Hexagonal grid: 19 cells (3x3 center + 6 outer + 3 corners) — create raised ridges
  const hexRadius = 1.5;
  const hexHeight = 0.1;
  const hexWallThickness = 0.05;
  const hexGeometry = new THREE.ExtrudeGeometry(
    new THREE.Shape([
      [0, 0],
      [hexRadius, 0],
      [hexRadius * 0.5, hexRadius * Math.sqrt(3) / 2],
      [-hexRadius * 0.5, hexRadius * Math.sqrt(3) / 2],
      [-hexRadius, 0],
      [-hexRadius * 0.5, -hexRadius * Math.sqrt(3) / 2],
      [hexRadius * 0.5, -hexRadius * Math.sqrt(3) / 2],
      [0, 0]
    ]),
    { depth: hexHeight, bevelEnabled: false }
  );

  const hexMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 });
  const hexGroup = new THREE.Group();
  registry.hexGroup = hexGroup;
  registry.mainStructure.add(hexGroup);

  // Generate 19 hex cells in a hexagonal grid
  const hexPositions = [
    [0, 0], [0, 2 * hexRadius], [0, -2 * hexRadius],
    [hexRadius * 1.5, 0], [-hexRadius * 1.5, 0],
    [hexRadius * 1.5, hexRadius * Math.sqrt(3)], [-hexRadius * 1.5, hexRadius * Math.sqrt(3)],
    [hexRadius * 1.5, -hexRadius * Math.sqrt(3)], [-hexRadius * 1.5, -hexRadius * Math.sqrt(3)],
    [hexRadius * 3, 0], [-hexRadius * 3, 0],
    [hexRadius * 3, hexRadius * Math.sqrt(3)], [-hexRadius * 3, hexRadius * Math.sqrt(3)],
    [hexRadius * 3, -hexRadius * Math.sqrt(3)], [-hexRadius * 3, -hexRadius * Math.sqrt(3)],
    [0, hexRadius * Math.sqrt(3)], [0, -hexRadius * Math.sqrt(3)]
  ];

  hexPositions.forEach(pos => {
    const hex = new THREE.Mesh(hexGeometry, hexMaterial);
    hex.position.set(pos[0], hexHeight / 2, pos[1]);
    hexGroup.add(hex);
  });

  // Brine mirror layer: ultra-thin glossy plane inside hex cells
  const brineGeometry = new THREE.PlaneGeometry(hexRadius * 2, hexRadius * 2, 1, 1);
  const brineMaterial = new THREE.MeshStandardMaterial({ color: 0x87ceeb, roughness: 0.05, metalness: 0.9 });
  const brineGroup = new THREE.Group();
  registry.brineGroup = brineGroup;
  hexGroup.add(brineGroup);

  hexPositions.forEach(pos => {
    const brine = new THREE.Mesh(brineGeometry, brineMaterial);
    brine.rotation.x = -Math.PI / 2;
    brine.position.set(pos[0], 0, pos[1]);
    brineGroup.add(brine);
  });

  // Adjust shovel to lean against middle cone (index 1)
  const middleCone = registry.coneGroup.children[1];
  const shovel = registry.shovelGroup;
  const coneCenter = middleCone.position.clone();
  const shovelHandle = shovel.children[1];
  shovelHandle.position.set(coneCenter.x - 0.5, 0.6, coneCenter.z + 0.2);
  shovelHandle.rotation.z = Math.PI / 4;

  // Add sisal line between stakes
  const lineGeometry = new THREE.BufferGeometry();
  const lineMaterial = new THREE.MeshBasicMaterial({ color: 0x8b4513, transparent: true, opacity: 0.8 });
  const line = new THREE.Mesh(lineGeometry, lineMaterial);
  line.position.set(-4, 0, 0);
  line.scale.set(3, 0.01, 0.01);
  registry.stakeGroup.add(line);

  // Update camera to better frame scene
  camera.position.set(6, 3, 8);
  controls.target.set(0, 0.5, 0);
}