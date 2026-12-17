export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x87CEEB); // Sky base
  const ground = new THREE.Group();
  ground.userData.isGround = true;
  ground.position.y = 0;
  const groundGeo = new THREE.PlaneGeometry(100, 100);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xF0F8FF, metalness: 0.8, roughness: 0.2 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  ground.add(groundMesh);
  scene.add(ground);
  registry.ground = ground;

  // Lights
  const hemiLight = new THREE.HemisphereLight(0x404040, 0x87CEEB, 1.5);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xFFFFFF, 1.2);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);
  registry.lights = { hemi: hemiLight, dir: dirLight };

  // Camera setup
  camera.position.set(15, 10, 20);
  controls.target.set(0, 0, 0);

  // Hex grid base structure (19 cells)
  const hexSize = 5;
  const hexGrid = new THREE.Group();
  registry.mainStructure = hexGrid;
  for (let i = 0; i < 19; i++) {
    const x = (i % 4 - 1.5) * hexSize * 1.5;
    const y = Math.floor(i / 4) * hexSize * 1.5;
    const hex = new THREE.Group();
    const hexGeo = new THREE.CylinderGeometry(hexSize * 0.8, hexSize * 0.8, 0.2, 6);
    const hexMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, metalness: 0.9, roughness: 0.1 });
    const hexMesh = new THREE.Mesh(hexGeo, hexMat);
    hexMesh.position.set(x, 0, y);
    hex.add(hexMesh);
    hexGrid.add(hex);
  }
  scene.add(hexGrid);

  // Conical salt heaps (3)
  const coneGeo = new THREE.ConeGeometry(3, 6, 8);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xFFFFFF, metalness: 0.95, roughness: 0.05 });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.set(15, 0, 15);
  const cone2 = new THREE.Mesh(coneGeo, coneMat);
  cone2.position.set(15, 0, 30);
  const cone3 = new THREE.Mesh(coneGeo, coneMat);
  cone3.position.set(15, 0, 45);
  const heapGroup = new THREE.Group();
  heapGroup.add(cone);
  heapGroup.add(cone2);
  heapGroup.add(cone3);
  heapGroup.position.set(15, 0, 30);
  scene.add(heapGroup);
  registry.heaps = heapGroup;

  // Survey stakes & line
  const stakeGeo = new THREE.CylinderGeometry(0.1, 0.1, 2, 8);
  const stakeMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const stake1 = new THREE.Mesh(stakeGeo, stakeMat);
  stake1.position.set(-20, 0, 0);
  const stake2 = new THREE.Mesh(stakeGeo, stakeMat);
  stake2.position.set(-15, 0, 0);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-20, 0, 0),
    new THREE.Vector3(-15, 0, 0)
  ]);
  const lineMat = new THREE.LineBasicMaterial({ color: 0x8B4513 });
  const line = new THREE.Line(lineGeo, lineMat);
  const stakeGroup = new THREE.Group();
  stakeGroup.add(stake1);
  stakeGroup.add(stake2);
  stakeGroup.add(line);
  stakeGroup.position.set(-17.5, 0, 0);
  scene.add(stakeGroup);
  registry.stakes = stakeGroup;

  // Shovel (leaned against middle cone)
  const shovelGeo = new THREE.CylinderGeometry(0.3, 0.3, 2, 8);
  const shovelMat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
  const shovel = new THREE.Mesh(shovelGeo, shovelMat);
  shovel.position.set(15, 0, 30);
  shovel.rotation.z = Math.PI / 4;
  shovel.position.y = 0;
  shovel.position.x = 0;
  shovel.position.z = 0;
  scene.add(shovel);
  registry.shovel = shovel;

  // UI callbacks (Stage 3)
  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (val) => {
    // Flood logic delegated to Stage 3
  });
  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (val) => {
    // Color logic delegated to Stage 3
  });
  ui.addToggle('Ridge Relief Boost', false, (val) => {
    // Relief logic delegated to Stage 3
  });

  return { update: (dt, elapsed) => {} };
}