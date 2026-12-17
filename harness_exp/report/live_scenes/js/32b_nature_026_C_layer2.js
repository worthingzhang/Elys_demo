export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add interlocking hexagonal salt-ridge grid (19 cells)
  const hexGridGroup = new THREE.Group();
  registry.hexGridGroup = hexGridGroup;
  registry.mainStructure.add(hexGridGroup);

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
  const hexMesh = new THREE.Mesh(hexGeometry, hexMaterial);
  hexMesh.position.y = hexHeight / 2;
  hexGridGroup.add(hexMesh);

  // Add brine mirror layer (ultra-thin, glossy, sky-reflective)
  const brineGeometry = new THREE.PlaneGeometry(hexRadius * 2.5, hexRadius * 2.5, 1, 1);
  const brineMaterial = new THREE.MeshStandardMaterial({ color: 0x87ceeb, roughness: 0.05, metalness: 0.9 });
  const brineMirror = new THREE.Mesh(brineGeometry, brineMaterial);
  brineMirror.rotation.x = -Math.PI / 2;
  brineMirror.position.y = 0.01; // Slightly above ground for clean contact
  hexGridGroup.add(brineMirror);
  registry.brineMirror = brineMirror;

  // Add taut sisal line between survey stakes
  const lineGroup = new THREE.Group();
  registry.lineGroup = lineGroup;
  registry.stakeGroup.add(lineGroup);

  const lineGeometry = new THREE.CylinderGeometry(0.01, 0.01, 3, 8);
  const lineMaterial = new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.7, metalness: 0.1 });
  const line = new THREE.Mesh(lineGeometry, lineMaterial);
  line.position.set(-4.0, 0.75, 0); // Midway between stakes
  line.rotation.x = -Math.PI / 2;
  lineGroup.add(line);

  // Adjust shovel blade to rest flush on ground
  registry.shovelGroup.children[0].position.y = 0; // Blade

  // Add 3D hexagonal grid layout (19 cells: 3x3 center + 6 outer + 3 corners)
  const hexPositions = [
    [0, 0], [0, 2], [0, -2], [1, 1], [1, -1], [-1, 1], [-1, -1],
    [2, 0], [-2, 0], [1, 3], [1, -3], [-1, 3], [-1, -3], [2, 2], [2, -2], [-2, 2], [-2, -2]
  ].map(([x, y]) => [x * hexRadius * 2, y * hexRadius * 2]);

  hexPositions.forEach(([x, z]) => {
    const hex = hexMesh.clone();
    hex.position.set(x, hexHeight / 2, z);
    hexGridGroup.add(hex);
  });

  // Position brine mirror to cover hex grid
  brineMirror.scale.set(1.5, 1.5, 1.5);
  brineMirror.position.set(0, 0.01, 0);

  // Adjust camera for better framing
  camera.position.set(5, 3, 8);
  controls.target.set(0, 0.5, 0);
}