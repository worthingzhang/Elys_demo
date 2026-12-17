export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const main = registry.mainStructure;
  const ground = registry.ground;

  // Crew Cab & Roof Lightbar (crimson chrome)
  const cab = new THREE.Group();
  cab.position.set(0, 0.7, 0);
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1.2, 1.8),
    new THREE.MeshStandardMaterial({ color: 0xDC143C, metalness: 0.3, roughness: 0.4 })
  );
  cabBody.position.y = 0.6;
  cab.add(cabBody);
  const lightbar = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.1, 2.5),
    new THREE.MeshStandardMaterial({ color: 0xFF0000, emissive: 0xFF0000, emissiveIntensity: 1.5 })
  );
  lightbar.position.set(0, 1.2, 0);
  cab.add(lightbar);
  main.add(cab);

  // Ribbed Side Lockers (chrome)
  const locker = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.8, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  locker.rotation.x = -Math.PI / 2;
  locker.position.set(-1.5, 0.7, 0);
  main.add(locker);

  // Hydraulic Elevation Cylinders (chrome)
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  cylinder.position.set(0, 0.75, 0);
  main.add(cylinder);

  // Turntable Pedestal (chrome) - adjust position for clearance
  const pedestal = main.children.find(c => c instanceof THREE.Mesh && c.geometry instanceof THREE.CylinderGeometry);
  pedestal.position.set(0, 0, 0);
  pedestal.rotation.x = -Math.PI / 2;

  // Ladder Stages (silver steel)
  const ladder = new THREE.Group();
  ladder.position.set(0, 0, 0);
  const stage1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 3),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  stage1.position.set(0, 0, 0);
  ladder.add(stage1);

  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 3),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  stage2.position.set(0, 0, 0);
  ladder.add(stage2);

  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 3),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  stage3.position.set(0, 0, 0);
  ladder.add(stage3);

  // Rescue Basket (silver steel)
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.5, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  basket.position.set(0, 0, 0);
  ladder.add(basket);

  // Register new components
  registry.cab = cab;
  registry.locker = locker;
  registry.cylinder = cylinder;
  registry.ladder = ladder;
  registry.basket = basket;

  // Camera framing adjustment for rear view
  camera.position.set(0, 4, 12);
  controls.target.set(0, 0, 0);

  // UI Controls
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (val) => {
    const ladder = registry.ladder;
    const basket = registry.basket;
    ladder.rotation.x = -Math.PI / 2 + (val * Math.PI / 180);
    basket.rotation.x = -Math.PI / 2 + (val * Math.PI / 180);
    basket.position.set(0, 0, 0);
    basket.rotation.y = -Math.PI / 2;
  });

  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (val) => {
    const ladder = registry.ladder;
    const stage1 = ladder.children[0];
    const stage2 = ladder.children[1];
    const stage3 = ladder.children[2];
    const basket = registry.basket;
    const scale = val / 100;
    stage1.scale.set(scale, scale, scale);
    stage2.scale.set(scale, scale, scale);
    stage3.scale.set(scale, scale, scale);
    basket.scale.set(scale, scale, scale);
  });

  ui.addSlider('Turret Slew', -120, 120, 20, 5, (val) => {
    const pedestal = main.children.find(c => c instanceof THREE.Mesh && c.geometry instanceof THREE.CylinderGeometry);
    const ladder = registry.ladder;
    const cab = registry.cab;
    const angle = val * Math.PI / 180;
    pedestal.rotation.y = angle;
    ladder.rotation.y = angle;
    cab.rotation.y = angle;
  });
}