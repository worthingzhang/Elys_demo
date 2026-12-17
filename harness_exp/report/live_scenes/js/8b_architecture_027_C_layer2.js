export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Sail shells: three ribbed parabolic vaults anchored to podium
  const shells = new THREE.Group();
  shells.position.y = 5;
  registry.shells = shells;
  scene.add(shells);

  // Shell 1 (leftmost, smallest)
  const shell1 = new THREE.Group();
  shell1.position.set(-10, 5, 20);
  const shell1Geo = new THREE.CylinderGeometry(15, 15, 30, 16, 8);
  const shell1Mat = new THREE.MeshStandardMaterial({ color: 0xF0F0F0, metalness: 0.1, roughness: 0.8 });
  const shell1Mesh = new THREE.Mesh(shell1Geo, shell1Mat);
  shell1.add(shell1Mesh);
  shells.add(shell1);

  // Shell 2 (center)
  const shell2 = new THREE.Group();
  shell2.position.set(0, 5, 30);
  const shell2Geo = new THREE.CylinderGeometry(20, 20, 40, 16, 8);
  const shell2Mesh = new THREE.Mesh(shell2Geo, shell1Mat);
  shell2.add(shell2Mesh);
  shells.add(shell2);

  // Shell 3 (rightmost, tallest)
  const shell3 = new THREE.Group();
  shell3.position.set(10, 5, 40);
  const shell3Geo = new THREE.CylinderGeometry(25, 25, 50, 16, 8);
  const shell3Mesh = new THREE.Mesh(shell3Geo, shell1Mat);
  shell3.add(shell3Mesh);
  shells.add(shell3);

  // Recessed bronze glass curtain walls inside each shell mouth
  const walls = new THREE.Group();
  walls.position.y = 5;
  registry.walls = walls;
  scene.add(walls);

  // Wall for Shell 1
  const wall1 = new THREE.Group();
  wall1.position.set(-10, 5, 20);
  const wall1Geo = new THREE.BoxGeometry(10, 10, 10);
  const wall1Mat = new THREE.MeshStandardMaterial({ color: 0x806040, transparent: true, opacity: 0.35 });
  const wall1Mesh = new THREE.Mesh(wall1Geo, wall1Mat);
  wall1.add(wall1Mesh);
  walls.add(wall1);

  // Wall for Shell 2
  const wall2 = new THREE.Group();
  wall2.position.set(0, 5, 30);
  const wall2Mesh = new THREE.Mesh(wall1Geo, wall1Mat);
  wall2.add(wall2Mesh);
  walls.add(wall2);

  // Wall for Shell 3
  const wall3 = new THREE.Group();
  wall3.position.set(10, 5, 40);
  const wall3Mesh = new THREE.Mesh(wall1Geo, wall1Mat);
  wall3.add(wall3Mesh);
  walls.add(wall3);

  // Harbor bollard lights along podium waterfront edge
  const bollards = new THREE.Group();
  bollards.position.y = 0;
  registry.bollards = bollards;
  scene.add(bollards);

  // Six lights spaced along waterfront (x = -30 to +30, z = 0)
  const lightRadius = 0.5;
  const lightHeight = 2;
  for (let i = 0; i < 6; i++) {
    const light = new THREE.Group();
    light.position.set(i * 10 - 30, lightHeight, 0);
    const lightGeo = new THREE.CylinderGeometry(lightRadius, lightRadius, 3);
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xC0A060 });
    const lightMesh = new THREE.Mesh(lightGeo, lightMat);
    light.add(lightMesh);
    bollards.add(light);
  }

  // Camera framing tweak for hero view
  camera.position.set(20, 30, 60);
  controls.target.set(0, 0, 0);

  // Register new groups
  registry.shells = shells;
  registry.walls = walls;
  registry.bollards = bollards;

  // UI controls
  ui.addToggle('Foyer Gala Glow', true, () => {
    const walls = registry.walls.children;
    walls.forEach(w => w.material.opacity = w.material.opacity === 0.35 ? 0.8 : 0.35);
  });

  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (val) => {
    const dirLight = scene.children.find(c => c.isDirectionalLight);
    dirLight.position.set(10 * Math.cos(val * Math.PI / 180), 20, 10 * Math.sin(val * Math.PI / 180));
  });

  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (val) => {
    const walls = registry.walls.children;
    walls.forEach(w => w.material.opacity = val);
  });
}