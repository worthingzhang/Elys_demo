export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine materials and add details
  const chairBase = registry.mainStructure.children[0];
  chairBase.material = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.1, metalness: 0.9 });

  const vanityTop = registry.mainStructure.children[1];
  vanityTop.material = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.2, metalness: 0.1 });

  const poleBase = registry.mainStructure.children[3];
  poleBase.material = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 });

  // Add mirror ring with globe bulbs
  const mirrorRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.1, 32, 64),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.2, metalness: 0.8 })
  );
  mirrorRing.position.set(2.5, 1.5, 0);
  registry.mainStructure.add(mirrorRing);

  // Add 6 globe bulbs around mirror
  for (let i = 0; i < 6; i++) {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffff88, emissive: 0xffff88, emissiveIntensity: 0 })
    );
    bulb.position.set(2.5 + Math.cos(i * Math.PI * 2 / 6) * 1.5, 1.6, Math.sin(i * Math.PI * 2 / 6) * 1.5);
    registry.mainStructure.add(bulb);
    registry[`bulb_${i}`] = bulb;
  }

  // Add barber pole helical stripes
  const poleStripes = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 2.5, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })
  );
  poleStripes.position.set(-2.5, 0.1, 0);
  registry.mainStructure.add(poleStripes);

  // Add red-blue helical stripes
  const stripeGeometry = new THREE.CylinderGeometry(0.18, 0.18, 2.5, 32);
  const stripeMaterial = new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.3 });
  const stripe = new THREE.Mesh(stripeGeometry, stripeMaterial);
  stripe.position.set(-2.5, 0.1, 0);
  registry.mainStructure.add(stripe);

  // Add red helical stripe
  const redStripe = new THREE.Mesh(stripeGeometry, new THREE.MeshStandardMaterial({ color: 0xff0000, roughness: 0.3 }));
  redStripe.position.set(-2.5, 0.1, 0);
  registry.mainStructure.add(redStripe);

  // Add pole core light
  const poleCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 2.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x00ff00, emissive: 0x00ff00, emissiveIntensity: 0 })
  );
  poleCore.position.set(-2.5, 0.1, 0);
  registry.mainStructure.add(poleCore);

  // Add chair seat and backrest
  const chairSeat = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 1.0, 0.2, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5 })
  );
  chairSeat.position.set(0, 0.5, 0);
  registry.mainStructure.add(chairSeat);

  const chairBack = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 1.0, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5 })
  );
  chairBack.position.set(0, 0.8, -0.5);
  registry.mainStructure.add(chairBack);

  // Add footrest
  const footrest = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 0.1, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5 })
  );
  footrest.position.set(0, 0.2, -1.0);
  registry.mainStructure.add(footrest);

  // Add grooming cart tray
  const cartTray = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.05, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4 })
  );
  cartTray.position.set(-1.5, 0.4, 0);
  registry.mainStructure.add(cartTray);

  // Add clippers and tonic bottles
  const clippers = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.05, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 })
  );
  clippers.position.set(-1.5, 0.45, 0.3);
  registry.mainStructure.add(clippers);

  const tonicBottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x008888, roughness: 0.3 })
  );
  tonicBottle.position.set(-1.5, 0.45, -0.3);
  registry.mainStructure.add(tonicBottle);

  // Add floor tiles
  const floorTiles = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8, wireframe: true })
  );
  floorTiles.rotation.x = -Math.PI / 2;
  floorTiles.position.y = 0;
  scene.add(floorTiles);

  // Update camera for hero view
  camera.position.set(3, 2, 5);
  controls.target.set(0, 0.5, 0);

  // UI Controls
  ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, (value) => {
    const angle = (value / 100) * Math.PI * 2;
    chairBase.rotation.y = angle;
    chairBack.rotation.x = (value / 100) * Math.PI * 0.5;
  });

  ui.addToggle('Mirror & Pole Lights', true, (on) => {
    for (let i = 0; i < 6; i++) {
      registry[`bulb_${i}`].material.emissiveIntensity = on ? 1 : 0;
    }
    poleCore.material.emissiveIntensity = on ? 1 : 0;
  });

  ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, (speed) => {
    poleStripes.rotation.y = speed * 0.1;
    stripe.rotation.y = speed * 0.1;
    redStripe.rotation.y = speed * 0.1;
  });

  // Optional update function for smooth motion
  return {
    update(dt, elapsed) {
      // No additional animation needed for now
    }
  };
}