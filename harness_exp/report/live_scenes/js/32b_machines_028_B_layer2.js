export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const turntableBase = registry.turntableBase;
  const ladderBase = registry.ladderBase;
  const outriggers = registry.outriggers;

  // Crew Cab (panoramic, crimson with chrome trim)
  const cab = new THREE.Group();
  mainStructure.add(cab);
  registry.cab = cab;

  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 2.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0xc00000, roughness: 0.3, metalness: 0.5 })
  );
  cabBody.position.set(-2.5, 1.25, 0);
  cab.add(cabBody);

  const cabWindows = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.4, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.5, roughness: 0.1 })
  );
  cabWindows.position.set(-2.5, 1.25, 0);
  cab.add(cabWindows);

  // Roof Lightbar (red-blue flashing)
  const lightbar = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.2, metalness: 0.8 })
  );
  lightbar.position.set(-2.5, 3.2, 0);
  cab.add(lightbar);
  registry.lightbar = lightbar;

  // Side Equipment Lockers (ribbed, chrome)
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.7 });
  const locker = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.5, 1.2),
    lockerMat
  );
  locker.position.set(-1.5, 0.75, 0);
  mainStructure.add(locker);
  registry.locker = locker;

  // Turntable Pedestal: Add hydraulic cylinders (twin)
  const cylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
  );
  cylinder.position.set(0, 1.0, 3.5);
  turntableBase.add(cylinder);
  registry.hydraulicCylinder1 = cylinder;

  const cylinder2 = cylinder.clone();
  cylinder2.position.x = 0.5;
  turntableBase.add(cylinder2);
  registry.hydraulicCylinder2 = cylinder2;

  // Ladder Boom: Three-stage telescoping truss (nested)
  const ladderGroup = new THREE.Group();
  ladderBase.add(ladderGroup);
  registry.ladderGroup = ladderGroup;

  // Stage 1 (outermost)
  const stage1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 2.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  stage1.position.set(0, 0, 1.25);
  ladderGroup.add(stage1);
  registry.ladderStage1 = stage1;

  // Stage 2 (middle)
  const stage2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.25, 0.25, 2.0, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  stage2.position.set(0, 0, 1.0);
  ladderGroup.add(stage2);
  registry.ladderStage2 = stage2;

  // Stage 3 (innermost)
  const stage3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 1.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  stage3.position.set(0, 0, 0.75);
  ladderGroup.add(stage3);
  registry.ladderStage3 = stage3;

  // Rescue Basket (guardrailed platform)
  const basket = new THREE.Group();
  ladderGroup.add(basket);
  registry.basket = basket;

  const basketFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
  );
  basketFloor.rotation.x = -Math.PI / 2;
  basketFloor.position.set(0, 0, 0.75);
  basket.add(basketFloor);

  // Rails (4 sides)
  const railMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 });
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.5, 1.2),
    railMat
  );
  rail.position.set(0, 0.25, 0.6);
  basket.add(rail);

  const rail2 = rail.clone();
  rail2.position.x = 0.6;
  rail2.rotation.y = Math.PI / 2;
  basket.add(rail2);

  const rail3 = rail.clone();
  rail3.position.x = -0.6;
  rail3.rotation.y = Math.PI / 2;
  basket.add(rail3);

  const rail4 = rail.clone();
  rail4.position.z = -0.6;
  rail4.rotation.x = Math.PI / 2;
  basket.add(rail4);

  // Water Monitor Nozzle (tip)
  const nozzle = new THREE.Mesh(
    new THREE.ConeGeometry(0.1, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.3, metalness: 0.7 })
  );
  nozzle.position.set(0, 0.1, 0.75);
  basket.add(nozzle);
  registry.nozzle = nozzle;

  // Tires (6, rubber, flush on y=0)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.2 });
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.5, 32),
    tireMat
  );
  tire.rotation.z = Math.PI / 2;
  tire.position.y = 0.25;

  // Front-left
  const flTire = tire.clone();
  flTire.position.set(-3.5, 0.25, -1.5);
  mainStructure.add(flTire);
  registry.flTire = flTire;

  // Front-right
  const frTire = tire.clone();
  frTire.position.set(3.5, 0.25, -1.5);
  mainStructure.add(frTire);
  registry.frTire = frTire;

  // Rear-left
  const rlTire = tire.clone();
  rlTire.position.set(-3.5, 0.25, 1.5);
  mainStructure.add(rlTire);
  registry.rlTire = rlTire;

  // Rear-right
  const rrTire = tire.clone();
  rrTire.position.set(3.5, 0.25, 1.5);
  mainStructure.add(rrTire);
  registry.rrTire = rrTire;

  // Mid-left
  const mlTire = tire.clone();
  mlTire.position.set(-3.5, 0.25, 0);
  mainStructure.add(mlTire);
  registry.mlTire = mlTire;

  // Mid-right
  const mrTire = tire.clone();
  mrTire.position.set(3.5, 0.25, 0);
  mainStructure.add(mrTire);
  registry.mrTire = mrTire;

  // Adjust camera for better view
  camera.position.set(8, 6, 12);
  controls.target.set(0, 1, 0);
}