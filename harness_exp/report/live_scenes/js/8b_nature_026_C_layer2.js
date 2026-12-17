export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const hexSize = 5;
  const brineGroup = new THREE.Group();
  brineGroup.position.y = 0;
  registry.brine = brineGroup;

  const brineGeo = new THREE.PlaneGeometry(4, 4);
  const brineMat = new THREE.MeshStandardMaterial({ color: 0x87CEEB, metalness: 0.95, roughness: 0.05 });
  const brineMesh = new THREE.Mesh(brineGeo, brineMat);
  brineMesh.rotation.x = -Math.PI / 2;
  brineMesh.position.y = -0.01;
  brineGroup.add(brineMesh);

  const hexCells = registry.mainStructure.children;
  for (let i = 0; i < 19; i++) {
    const hex = hexCells[i];
    const brine = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), brineMat.clone());
    brine.rotation.x = -Math.PI / 2;
    brine.position.y = -0.01;
    hex.add(brine);
    brineGroup.add(brine);
  }

  // UI callbacks
  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (val) => {
    brineMat.opacity = val;
    brineMat.transparent = true;
    brineMat.depthWrite = false;
  });

  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (val) => {
    const tint = val / 100;
    brineMat.color.setRGB(
      1 - (1 - tint) * 0.5,  // Red
      0.5 + (tint - 0.5) * 0.5,  // Green
      0.5 + (tint - 0.5) * 0.5   // Blue
    );
  });

  ui.addToggle('Ridge Relief Boost', false, (val) => {
    const scale = val ? 1.5 : 1;
    for (const hex of hexCells) {
      hex.scale.set(scale, scale, scale);
    }
  });

  registry.brineMaterial = brineMat;
  registry.brine = brineGroup;
  return { update: (dt, elapsed) => {} };
}