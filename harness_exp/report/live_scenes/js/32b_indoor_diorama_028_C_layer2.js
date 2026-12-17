export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Proofing Press: Impression Cylinder & Hand Crank
  const cylinderGroup = new THREE.Group();
  registry.cylinderGroup = cylinderGroup;
  registry.mainStructure.add(cylinderGroup);

  // Cylinder body (rolling impression)
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  cylinder.position.set(0, 0.5, 0);
  cylinderGroup.add(cylinder);
  registry.cylinder = cylinder;

  // Hand crank wheel (spoked, coaxial)
  const crank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  crank.position.set(0, 0.5, 0.8);
  crank.rotation.z = Math.PI / 2;
  cylinderGroup.add(crank);
  registry.crank = crank;

  // Press bed rails (twin, flush with cylinder)
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.1, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  rail.position.set(-0.75, 0.3, 0);
  cylinderGroup.add(rail);
  registry.pressRailLeft = rail;

  const railRight = rail.clone();
  railRight.position.x = 0.75;
  cylinderGroup.add(railRight);
  registry.pressRailRight = railRight;

  // Type-case Cabinet: Grid Compartments (metallic lead type blocks)
  const typeCaseGrid = new THREE.Group();
  registry.typeCaseGrid = typeCaseGrid;
  registry.typeCase.add(typeCaseGrid);

  const typeBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.3, metalness: 0.7 })
  );
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const block = typeBlock.clone();
      block.position.set(-2.8 + i * 0.2, 0.75 + 0.05, -0.3 + j * 0.2);
      typeCaseGrid.add(block);
    }
  }

  // Inking Table: Marble Slab, Brayer Roller, Ink Tins
  const inkingProps = new THREE.Group();
  registry.inkingProps = inkingProps;
  registry.inkingTable.add(inkingProps);

  // Marble inking slab
  const marbleSlab = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.05, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC, roughness: 0.2, metalness: 0.1 })
  );
  marbleSlab.position.set(0, 0.3, 0.3);
  inkingProps.add(marbleSlab);
  registry.marbleSlab = marbleSlab;

  // Rubber brayer roller
  const brayer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.4, metalness: 0.1 })
  );
  brayer.position.set(0, 0.35, 0.7);
  inkingProps.add(brayer);
  registry.brayer = brayer;

  // Ink tins (3 small cylinders)
  const inkTin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.5, metalness: 0.2 })
  );
  inkTin.position.set(-0.4, 0.3, 0.3);
  inkingProps.add(inkTin);
  registry.inkTin1 = inkTin;

  const inkTin2 = inkTin.clone();
  inkTin2.position.set(0.4, 0.3, 0.3);
  inkingProps.add(inkTin2);
  registry.inkTin2 = inkTin2;

  // Overhead Drying Rack: Steel rods with posters
  const dryingRack = new THREE.Group();
  registry.dryingRack = dryingRack;
  dryingRack.position.set(0, 1.5, 0);
  dryingRack.userData.floating = true;
  scene.add(dryingRack);

  // Steel rods (horizontal)
  const rod = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 3.0),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  rod.position.set(0, 0, 0);
  dryingRack.add(rod);
  registry.dryingRod = rod;

  // Poster sheets (4 geometric posters)
  const poster = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.8, metalness: 0.1 })
  );
  poster.position.set(-1.2, 0.1, 0);
  poster.rotation.x = -Math.PI / 2;
  dryingRack.add(poster);
  registry.poster1 = poster;

  const poster2 = poster.clone();
  poster2.position.x = -0.4;
  dryingRack.add(poster2);
  registry.poster2 = poster2;

  const poster3 = poster.clone();
  poster3.position.x = 0.4;
  dryingRack.add(poster3);
  registry.poster3 = poster3;

  const poster4 = poster.clone();
  poster4.position.x = 1.2;
  dryingRack.add(poster4);
  registry.poster4 = poster4;

  // Camera adjustment
  camera.position.set(2.5, 2.5, 5);
  controls.target.set(0, 0.5, 0);
}