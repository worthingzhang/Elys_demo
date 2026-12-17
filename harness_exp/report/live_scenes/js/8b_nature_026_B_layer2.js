export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Brine mirror layer inside hex cells (recessed, glossy, reflective)
  const brineGroup = new THREE.Group();
  registry.brine = brineGroup;
  const hexCells = registry.mainStructure.children;
  const brineGeo = new THREE.PlaneGeometry(5, 5);
  const brineMat = new THREE.MeshStandardMaterial({ color: 0x87CEEB, metalness: 0.95, roughness: 0.05, transparent: true, opacity: 0.9 });
  const brineMesh = new THREE.Mesh(brineGeo, brineMat);
  brineMesh.rotation.x = -Math.PI / 2;
  brineMesh.position.y = -0.1; // recessed below crust
  brineGroup.add(brineMesh);

  // Add brine to each hex cell
  hexCells.forEach((hex, i) => {
    const x = (i % 4 - 1.5) * 7.5;
    const y = Math.floor(i / 4) * 7.5;
    hex.position.set(x, 0, y);
    brineGroup.position.set(x, 0, y);
  });

  // Add brine mirror to scene
  scene.add(brineGroup);

  // Conical salt heaps: adjust position to align with crust edge
  registry.heaps.position.set(15, 0, 30);
  registry.heaps.scale.set(0.9, 0.9, 0.9);

  // Survey stakes: adjust to avoid burying under heaps
  registry.stakes.position.set(-17.5, 0, 0);
  registry.stakes.scale.set(1, 1, 1);

  // Shovel: reposition to lean against middle cone
  registry.shovel.position.set(15, 0, 30);
  registry.shovel.rotation.z = Math.PI / 4;
  registry.shovel.position.y = 0;

  // Add brine mirror to each hex cell (nested under hexGroup)
  const brineMeshes = [];
  hexCells.forEach((hex, i) => {
    const x = (i % 4 - 1.5) * 7.5;
    const y = Math.floor(i / 4) * 7.5;
    const brine = new THREE.Mesh(brineGeo.clone(), brineMat.clone());
    brine.position.set(x, -0.1, y);
    brine.rotation.x = -Math.PI / 2;
    hex.add(brine);
    brineMeshes.push(brine);
  });

  // Register brine group
  registry.brine = brineGroup;

  // Add UI callbacks for Stage 3 (Stage 2 only sets up structure)
  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (val) => {
    // Flood logic delegated to Stage 3
  });
  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (val) => {
    // Color logic delegated to Stage 3
  });
  ui.addToggle('Ridge Relief Boost', false, (val) => {
    // Relief logic delegated to Stage 3
  });

  // Camera target adjustment for better view
  controls.target.set(0, 0, 0);
  camera.position.set(20, 12, 30);

  return { update: (dt, elapsed) => {} };
}