export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground } = registry;
  const chassis = mainStructure.children[0];

  // Roof lightbar (crimson with blue glow)
  const lightbar = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.2, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xDC143C, metalness: 0.8, roughness: 0.1 })
  );
  lightbar.position.y = 1.5;
  lightbar.position.z = 0.25;
  lightbar.rotation.x = -Math.PI / 2;
  mainStructure.add(lightbar);

  // Crew cab (panoramic)
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xDC143C, metalness: 0.7, roughness: 0.3 })
  );
  cab.position.set(0, 1.25, 0);
  mainStructure.add(cab);

  // Side lockers (ribbed)
  const locker = (i) => {
    const l = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 1.2, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xDC143C, metalness: 0.6, roughness: 0.4 })
    );
    l.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * 24), 3));
    l.position.set(i * 1.5 - 1.5, 0.8, 0);
    l.rotation.x = -Math.PI / 2;
    return l;
  };
  [0, 1, 2].forEach(i => mainStructure.add(locker(i)));

  // Turntable pedestal (chrome) + elevation cylinders
  const pedestal = mainStructure.children[2];
  const cylinders = new THREE.Group();
  cylinders.position.set(0, 0, 0);
  const cyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  cyl.position.set(0, 0.75, 0);
  cylinders.add(cyl);
  mainStructure.add(cylinders);

  // Ladder stages (silver truss)
  const ladder = new THREE.Group();
  ladder.position.set(0, 0, 0);
  const stage1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 3),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  stage1.position.set(0, 0, 0);
  ladder.add(stage1);

  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 2.5),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  stage2.position.set(0, 0, 0);
  ladder.add(stage2);

  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 2),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  stage3.position.set(0, 0, 0);
  ladder.add(stage3);

  // Rescue basket (guardrail + nozzle)
  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.8, roughness: 0.2 })
  );
  basket.position.set(0, 0, 0);
  basket.rotation.x = -Math.PI / 2;
  const guardrail = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.1, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.8, roughness: 0.2 })
  );
  guardrail.position.set(0, 0.25, 0);
  basket.add(guardrail);
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x0000FF, metalness: 0.9, roughness: 0.1 })
  );
  nozzle.position.set(0, 0, 0.25);
  basket.add(nozzle);

  // Register ladder and basket
  registry.ladder = ladder;
  registry.basket = basket;

  // UI Controls
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (val) => {
    const angle = val * Math.PI / 180;
    ladder.rotation.x = -angle;
    basket.rotation.x = -angle;
    basket.position.set(0, 0, 0);
    basket.rotation.y = 0;
  });
  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (val) => {
    const scale = val / 100;
    ladder.scale.set(scale, scale, scale);
  });
  ui.addSlider('Turret Slew', -120, 120, 20, 5, (val) => {
    const angle = val * Math.PI / 180;
    mainStructure.rotation.y = angle;
    ladder.rotation.y = angle;
    basket.rotation.y = angle;
  });

  // Finalize camera
  camera.position.set(0, 3, 8);
  controls.target.set(0, 0, 0);
  registry.camera = camera;
  registry.mainStructure = mainStructure;
  registry.ground = ground;
  registry.ladder = ladder;
  registry.basket = basket;
}