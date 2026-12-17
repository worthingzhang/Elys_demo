export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine box base: checkered crimson-cream hardwood with chamfered walnut trim
  const checkeredMat = new THREE.MeshStandardMaterial({ color: 0x8B0000, roughness: 0.6, metalness: 0.1 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xFFE4C4, roughness: 0.6, metalness: 0.1 });
  const walnutMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.6, metalness: 0.1 });

  // Create checkered pattern on box sides (simplified: 4x4 grid)
  const boxGeo = new THREE.BoxGeometry(2, 2, 2);
  const boxMesh = new THREE.Mesh(boxGeo, checkeredMat);
  boxMesh.position.set(0, 0, 0);
  registry.boxBase.material = checkeredMat;

  // Add chamfered walnut trim (simplified as 4 corner strips)
  const trimGeo = new THREE.BoxGeometry(0.1, 0.2, 2.2);
  const trim = new THREE.Mesh(trimGeo, walnutMat);
  trim.position.set(1.0, 1.0, 0);
  registry.mainStructure.add(trim);

  const trim2 = new THREE.Mesh(trimGeo, walnutMat);
  trim2.position.set(-1.0, 1.0, 0);
  registry.mainStructure.add(trim2);

  const trim3 = new THREE.Mesh(trimGeo, walnutMat);
  trim3.position.set(0, 1.0, 1.1);
  trim3.rotation.y = Math.PI / 2;
  registry.mainStructure.add(trim3);

  const trim4 = new THREE.Mesh(trimGeo, walnutMat);
  trim4.position.set(0, 1.0, -1.1);
  trim4.rotation.y = Math.PI / 2;
  registry.mainStructure.add(trim4);

  // Crank handle: brass shaft with red wooden grip
  const crankShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xD4AF37, roughness: 0.3, metalness: 0.8 })
  );
  crankShaft.position.set(1.1, 0.5, 0);
  registry.crankMount = crankShaft;

  const grip = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8B0000, roughness: 0.6, metalness: 0.1 })
  );
  grip.position.set(1.1, 0.5, 0.25);
  registry.mainStructure.add(grip);

  // Lid: hinged at rear, open 45 degrees
  registry.lid.rotation.x = -Math.PI / 4;
  registry.lid.position.y = 1.1;

  // Helical chrome spring: anchored to floor, expands upward
  const spring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.2, metalness: 0.9 })
  );
  spring.position.set(0, 0.1, 0);
  registry.springAnchor = spring;

  // Jester head: geometric, with pleated collar and belled cap
  const jesterHead = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xFF6347, roughness: 0.5, metalness: 0.3 })
  );
  jesterHead.position.set(0, 0.2, 0);
  registry.jesterHead = jesterHead;

  // Add collar ruff (3 pleats)
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.05, 16, 3),
    new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.6, metalness: 0.1 })
  );
  collar.position.set(0, 0.6, 0);
  registry.mainStructure.add(collar);

  // Belled fool's cap (3 points)
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.2, 0.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x0000FF, roughness: 0.6, metalness: 0.1 })
  );
  cap.position.set(0, 0.9, 0);
  registry.mainStructure.add(cap);

  // UI Controls
  ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, (value) => {
    const lift = value / 100;
    registry.lid.rotation.x = -Math.PI / 4 * lift;
    registry.lid.position.y = 1.1 + lift * 0.5;
    registry.springAnchor.position.y = 0.1 + lift * 1.5;
    registry.jesterHead.position.y = 0.2 + lift * 2.0;
    registry.collar.position.y = 0.6 + lift * 2.0;
    registry.cap.position.y = 0.9 + lift * 2.0;
  });

  ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, (value) => {
    const angle = (value * Math.PI) / 180;
    registry.crankMount.rotation.z = angle;
    registry.jesterHead.rotation.y = angle * 0.2;
  });

  ui.addButton('Snap Closed / Pop Up!', () => {
    const isClosed = registry.lid.rotation.x === 0;
    if (isClosed) {
      registry.lid.rotation.x = -Math.PI / 4;
      registry.lid.position.y = 1.1;
      registry.springAnchor.position.y = 1.6;
      registry.jesterHead.position.y = 2.2;
      registry.collar.position.y = 2.6;
      registry.cap.position.y = 2.9;
    } else {
      registry.lid.rotation.x = 0;
      registry.lid.position.y = 1.1;
      registry.springAnchor.position.y = 0.1;
      registry.jesterHead.position.y = 0.2;
      registry.collar.position.y = 0.6;
      registry.cap.position.y = 0.9;
    }
  });

  // Camera framing
  camera.position.set(3, 2, 5);
  controls.target.set(0, 0.5, 0);

  // Optional update loop for smooth motion
  return {
    update(dt, elapsed) {
      // No animation needed for now; UI controls handle all motion
    }
  };
}