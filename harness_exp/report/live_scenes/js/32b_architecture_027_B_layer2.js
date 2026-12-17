export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const podiumUpper = mainStructure.children.find(c => c.position.y === 1.5 && c.geometry.type === 'BoxGeometry');
  const shellRibs = mainStructure.children.find(c => c.position.y === 2 && c.children.length === 3);

  // Sail shells: 3 overlapping ribbed parabolic white-ceramic vaults
  const shellGroup = new THREE.Group();
  mainStructure.add(shellGroup);
  registry.shellGroup = shellGroup;

  for (let i = 0; i < 3; i++) {
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 2, 3, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.3, metalness: 0.1 })
    );
    shell.rotation.x = -Math.PI / 2;
    shell.position.set(-2 + i * 4, 2.5, 0);
    shell.scale.set(1, 1, 0.8 + i * 0.2); // Progressive height
    shellGroup.add(shell);

    // Add ribs (radial segments)
    const ribGeometry = new THREE.CylinderGeometry(0.05, 0.05, 3, 1, 1, true);
    for (let j = 0; j < 8; j++) {
      const rib = new THREE.Mesh(ribGeometry, shell.material);
      rib.rotation.z = (j / 8) * Math.PI * 2;
      rib.position.set(0, 0, 0);
      shell.add(rib);
    }
  }

  // Bronze-framed glass curtain walls (recessed under shells)
  const curtainGroup = new THREE.Group();
  mainStructure.add(curtainGroup);
  registry.curtainGroup = curtainGroup;

  for (let i = 0; i < 3; i++) {
    const curtain = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 2, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.2, metalness: 0.8 })
    );
    curtain.position.set(-2 + i * 4, 2.25, 0);
    curtainGroup.add(curtain);

    // Inner glass (transparent)
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 1.8, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.35 })
    );
    glass.position.set(0, 0, 0);
    curtain.add(glass);
  }

  // Harbor bollard lights (6 along waterfront edge)
  const bollardGroup = new THREE.Group();
  scene.add(bollardGroup);
  registry.bollardGroup = bollardGroup;

  for (let i = 0; i < 6; i++) {
    const bollard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xc0a060, roughness: 0.4, metalness: 0.6 })
    );
    bollard.position.set(-10 + i * 4, 0.5, -9.5);
    bollardGroup.add(bollard);

    // Light top
    const lightTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffd700, emissive: 0xffd700, emissiveIntensity: 0.1 })
    );
    lightTop.position.set(0, 0.75, 0);
    bollard.add(lightTop);
  }

  // Adjust camera for better view
  camera.position.set(12, 10, 10);
  controls.target.set(0, 2, 0);
}