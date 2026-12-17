export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;

  // Barber Chair: Seat, Backrest, Armrests, Footrest
  const chairSeat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 0.4, 32),
    new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3, metalness: 0.1 })
  );
  chairSeat.position.set(0, 0.4, 0);
  chairSeat.rotation.x = -Math.PI / 2;
  mainStructure.add(chairSeat);

  const chairBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.8, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3, metalness: 0.1 })
  );
  chairBack.position.set(0, 0.7, 0.5);
  chairBack.rotation.x = -Math.PI / 2;
  mainStructure.add(chairBack);

  const armrestLeft = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3, metalness: 0.1 })
  );
  armrestLeft.position.set(-0.6, 0.5, 0.2);
  mainStructure.add(armrestLeft);

  const armrestRight = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.2, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x330000, roughness: 0.3, metalness: 0.1 })
  );
  armrestRight.position.set(0.6, 0.5, 0.2);
  mainStructure.add(armrestRight);

  const footrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 0.1, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6 })
  );
  footrest.position.set(0, 0.1, -0.8);
  footrest.rotation.x = -Math.PI / 2;
  mainStructure.add(footrest);

  // Vanity: Sink, Faucet, Mirror, Globe Bulbs
  const sink = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 })
  );
  sink.position.set(2.5, 0.1, 0.5);
  mainStructure.add(sink);

  const faucet = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.4, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.2, metalness: 0.8 })
  );
  faucet.position.set(2.5, 0.4, 0.5);
  mainStructure.add(faucet);

  const mirrorFrame = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.1, metalness: 0.9 })
  );
  mirrorFrame.position.set(2.5, 1.0, 0.5);
  mirrorFrame.rotation.x = -Math.PI / 2;
  mainStructure.add(mirrorFrame);

  const mirrorBulbs = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xffaa00, emissiveIntensity: 0 })
    );
    bulb.position.set(Math.cos(i * Math.PI / 3), 1.2, Math.sin(i * Math.PI / 3));
    mirrorBulbs.add(bulb);
  }
  mirrorBulbs.position.set(2.5, 1.0, 0.5);
  mainStructure.add(mirrorBulbs);
  registry.mirrorBulbs = mirrorBulbs;

  // Barber Pole: Helical Stripes
  const poleStripes = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.15, 2.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.3 })
  );
  poleStripes.position.set(-2.5, 0.1, 0);
  mainStructure.add(poleStripes);

  const poleCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x0000ff, emissive: 0x0000ff, emissiveIntensity: 0 })
  );
  poleCore.position.set(-2.5, 0.1, 0);
  mainStructure.add(poleCore);
  registry.poleCore = poleCore;

  // Grooming Cart: Clippers, Comb Tray, Tonic Bottles
  const cartTop = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.1, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 })
  );
  cartTop.position.set(-1.5, 0.4, 0);
  mainStructure.add(cartTop);

  const clippers = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.05, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.2, metalness: 0.8 })
  );
  clippers.position.set(-1.5, 0.45, 0.3);
  mainStructure.add(clippers);

  const combTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.02, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 })
  );
  combTray.position.set(-1.5, 0.45, -0.3);
  mainStructure.add(combTray);

  const tonicBottles = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.15, 32),
    new THREE.MeshStandardMaterial({ color: 0x008888, roughness: 0.3 })
  );
  tonicBottles.position.set(-1.5, 0.45, 0);
  mainStructure.add(tonicBottles);

  // Floor Tiling (black-and-white)
  const floorTiles = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.8 })
  );
  floorTiles.rotation.x = -Math.PI / 2;
  floorTiles.position.y = 0;
  floorTiles.position.z = 0;
  floorTiles.scale.set(1.0, 1.0, 1.0);
  scene.add(floorTiles);
  registry.floorTiles = floorTiles;

  // Wall Wainscoting (dark paneling)
  const wainscoting = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.7 })
  );
  wainscoting.rotation.y = Math.PI / 2;
  wainscoting.position.set(0, 0.75, -3);
  mainStructure.add(wainscoting);

  // Register new groups
  registry.chairSeat = chairSeat;
  registry.chairBack = chairBack;
  registry.footrest = footrest;
  registry.sink = sink;
  registry.faucet = faucet;
  registry.mirrorFrame = mirrorFrame;
  registry.poleStripes = poleStripes;
  registry.cartTop = cartTop;
  registry.clippers = clippers;
  registry.combTray = combTray;
  registry.tonicBottles = tonicBottles;
  registry.wainscoting = wainscoting;

  // Adjust camera for better view
  camera.position.set(3, 2, 5);
  controls.target.set(0, 0.5, 0);
}