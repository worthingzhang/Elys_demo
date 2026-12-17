export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Camshaft: polished steel shaft with 4 egg-shaped lobes, 5 bearings
  const camshaft = new THREE.Group();
  camshaft.position.set(0, 1.5, 0); // align with bearing saddles
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 4.8, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.1, metalness: 0.9 })
  );
  shaft.position.y = 0.15;
  camshaft.add(shaft);

  // Cam lobes: 4 egg-shaped lobes, phased at 90°
  const lobeGeometry = new THREE.SphereGeometry(0.3, 16, 16);
  const lobeMaterial = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const lobe = new THREE.Mesh(lobeGeometry, lobeMaterial);
    lobe.position.x = (i - 1.5) * 1.2; // align with bearing positions
    lobe.position.y = 0.15;
    lobe.position.z = 0.2; // offset slightly to avoid clipping
    lobe.rotation.z = Math.PI / 2; // rotate to egg shape
    lobe.scale.set(1, 0.5, 1); // egg shape
    camshaft.add(lobe);
  }

  // Timing pulley: front toothed aluminum pulley
  const pulley = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.1, 16, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 })
  );
  pulley.position.set(-2.4, 0.15, 0.2); // front of camshaft
  pulley.rotation.z = Math.PI / 2;
  camshaft.add(pulley);

  // Valve train: 4 vertical valves with springs, rocker arms, bronze guides
  const valveTrain = new THREE.Group();
  valveTrain.position.set(0, 1.5, 0); // align with camshaft
  for (let i = 0; i < 4; i++) {
    const valveGroup = new THREE.Group();
    valveGroup.position.x = (i - 1.5) * 1.2;

    // Valve stem (steel)
    const valveStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.1, metalness: 0.9 })
    );
    valveStem.position.y = 0.15;
    valveGroup.add(valveStem);

    // Bronze guide sleeve
    const guide = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.4, metalness: 0.6 })
    );
    guide.position.y = 0.15;
    guide.position.z = 0.1;
    valveGroup.add(guide);

    // Spring (blue steel coil)
    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x0066CC, roughness: 0.3, metalness: 0.5 })
    );
    spring.position.y = 0.15 + 0.5;
    spring.position.z = 0.1;
    valveGroup.add(spring);

    // Rocker arm (aluminum)
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 })
    );
    rocker.position.y = 0.15 + 0.7;
    rocker.position.z = 0.1;
    rocker.rotation.x = Math.PI / 2;
    valveGroup.add(rocker);

    valveTrain.add(valveGroup);
  }

  // Register components
  registry.camshaft = camshaft;
  registry.valveTrain = valveTrain;
  scene.add(camshaft, valveTrain);

  // Update camera to fit new components
  camera.position.set(4, 3, 4);
  controls.target.set(0, 1, 0);
  controls.update();
}