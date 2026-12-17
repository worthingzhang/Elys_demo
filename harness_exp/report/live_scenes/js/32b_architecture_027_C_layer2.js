export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const podiumUpper = mainStructure.children.find(c => c.position.y === 1.5 && c.geometry.type === 'BoxGeometry');
  const shellRibs = mainStructure.children.find(c => c.name === 'shellRibs') || new THREE.Group();

  // Add three overlapping white-ceramic sail shells (parabolic vaults)
  const sailShells = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 2, 0.5, 32, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.3, metalness: 0.1 })
    );
    shell.rotation.x = Math.PI / 2;
    shell.position.set(-2 + i * 4, 2.25, 0);
    shell.scale.set(1, 1, 0.5 + i * 0.2); // Progressive height
    sailShells.add(shell);
  }
  mainStructure.add(sailShells);
  registry.sailShells = sailShells;

  // Add recessed bronze-mullioned glass curtain walls beneath each shell
  const curtainWalls = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 0.8, 0.2, 1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.6, metalness: 0.3 })
    );
    wall.position.set(-2 + i * 4, 1.8, 0);
    wall.rotation.x = Math.PI / 2;
    curtainWalls.add(wall);
  }
  mainStructure.add(curtainWalls);
  registry.curtainWalls = curtainWalls;

  // Add six brass bollard lights along the waterfront edge
  const bollards = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.4, metalness: 0.6 })
    );
    bollard.position.set(-10 + i * 4, 0.5, -9.5);
    bollards.add(bollard);
  }
  scene.add(bollards);
  registry.bollards = bollards;

  // Minor camera adjustment for better 3/4 framing
  camera.position.set(18, 12, 18);
  controls.target.set(0, 1.5, 0);
}