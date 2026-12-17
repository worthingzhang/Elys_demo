export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Adjust ladder base to sit atop turntable (coaxial alignment)
  registry.ladderBase.position.y = 0.75; // Align with turntable top
  registry.ladderBase.position.z = 3.5;  // Center over turntable

  // Create turntable group for rotation
  const turntableGroup = new THREE.Group();
  turntableGroup.add(registry.turntableBase);
  turntableGroup.add(registry.ladderBase);
  registry.mainStructure.add(turntableGroup);
  registry.turntableGroup = turntableGroup;

  // Add ladder stages (3-stage telescoping truss)
  const ladderStage1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 3, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  ladderStage1.position.set(0, 0.75, 3.5);
  turntableGroup.add(ladderStage1);
  registry.ladderStage1 = ladderStage1;

  const ladderStage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 2.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  ladderStage2.position.set(0, 0.75, 3.5);
  ladderStage1.add(ladderStage2);
  registry.ladderStage2 = ladderStage2;

  const ladderStage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 2, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  ladderStage3.position.set(0, 0.75, 3.5);
  ladderStage2.add(ladderStage3);
  registry.ladderStage3 = ladderStage3;

  // Add rescue basket at tip (guardrailed platform)
  const basket = new THREE.Group();
  const basketBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.3, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
  );
  basketBase.position.set(0, 0.15, 0);
  basket.add(basketBase);

  // Add railings (4 sides)
  const railingMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 });
  const railing = (x, z, w, h) => new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.1),
    railingMat
  );

  basket.add(railing(0.6, 0.6, 0.1, 0.5)); // front
  basket.add(railing(0.6, -0.6, 0.1, 0.5)); // back
  basket.add(railing(-0.6, 0, 1.2, 0.1)); // left
  basket.add(railing(0.6, 0, 1.2, 0.1)); // right

  ladderStage3.add(basket);
  registry.basket = basket;

  // Add hydraulic cylinders for turntable elevation
  const cylinderMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 });
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 1.2, 16),
    cylinderMat
  );
  cylinder.position.set(0, 0.75, 3.5);
  turntableGroup.add(cylinder);
  registry.hydraulicCylinder = cylinder;

  // Add roof lightbar (panoramic cab)
  const lightbar = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.2, metalness: 0.8 })
  );
  lightbar.position.set(0, 2.0, 0);
  registry.mainStructure.add(lightbar);
  registry.lightbar = lightbar;

  // Add side equipment lockers (ribbed)
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 });
  const locker = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.0, 0.3),
    lockerMat
  );
  locker.position.set(-2.5, 0.75, 1.5);
  registry.mainStructure.add(locker);
  registry.leftLocker = locker;

  const locker2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.0, 0.3),
    lockerMat
  );
  locker2.position.set(2.5, 0.75, 1.5);
  registry.mainStructure.add(locker2);
  registry.rightLocker = locker2;

  // Add tires (6 wheels)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.8, metalness: 0.2 });
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.3, 32),
    tireMat
  );
  tire.position.y = 0.15;

  // Front-left
  const flTire = tire.clone();
  flTire.position.set(-3.5, 0.15, -1.5);
  registry.mainStructure.add(flTire);
  registry.flTire = flTire;

  // Front-right
  const frTire = tire.clone();
  frTire.position.set(3.5, 0.15, -1.5);
  registry.mainStructure.add(frTire);
  registry.frTire = frTire;

  // Rear-left
  const rlTire = tire.clone();
  rlTire.position.set(-3.5, 0.15, 1.5);
  registry.mainStructure.add(rlTire);
  registry.rlTire = rlTire;

  // Rear-right
  const rrTire = tire.clone();
  rrTire.position.set(3.5, 0.15, 1.5);
  registry.mainStructure.add(rrTire);
  registry.rrTire = rrTire;

  // Mid-left
  const mlTire = tire.clone();
  mlTire.position.set(-3.5, 0.15, 0);
  registry.mainStructure.add(mlTire);
  registry.mlTire = mlTire;

  // Mid-right
  const mrTire = tire.clone();
  mrTire.position.set(3.5, 0.15, 0);
  registry.mainStructure.add(mrTire);
  registry.mrTire = mrTire;

  // Camera adjustment for better framing
  camera.position.set(12, 6, 12);
  controls.target.set(0, 1, 0);
}