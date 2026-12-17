export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Camshaft: polished steel shaft with 4 cam lobes, 5 bearing journals
  const camshaftGroup = new THREE.Group();
  camshaftGroup.position.set(0, 1.5, 0); // align with bearing saddles
  registry.camshaftGroup = camshaftGroup;

  // Camshaft shaft (cylinder)
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 5, 16),
    new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.1, metalness: 0.9 })
  );
  shaft.position.y = 0.15;
  camshaftGroup.add(shaft);

  // Cam lobes (4, egg-shaped, phased at 90°)
  const lobeGeometry = new THREE.SphereGeometry(0.3, 16, 16);
  const lobeMaterial = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 });
  const lobeOffset = 1.2; // spacing between lobes
  const lobePositions = [-1.8, -0.6, 0.6, 1.8]; // aligned with bearing saddles (centered)

  for (let i = 0; i < 4; i++) {
    const lobe = new THREE.Mesh(lobeGeometry, lobeMaterial);
    lobe.position.set(lobePositions[i], 0.15, 0);
    lobe.rotation.x = Math.PI / 2; // rotate to lie on shaft
    lobe.scale.set(1, 0.5, 1); // egg shape
    camshaftGroup.add(lobe);
  }

  // Timing pulley (front, toothed, with degree markings)
  const pulley = new THREE.Mesh(
    new THREE.TorusGeometry(0.8, 0.1, 16, 32),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 })
  );
  pulley.position.set(-2.4, 0.15, 0); // front end of shaft
  pulley.rotation.x = Math.PI / 2;
  camshaftGroup.add(pulley);
  registry.pulley = pulley;

  // Valve train: 4 vertical valves with springs, rocker arms, bronze guides
  const valveTrainGroup = new THREE.Group();
  valveTrainGroup.position.set(0, 1.5, 0); // same height as camshaft
  registry.valveTrainGroup = valveTrainGroup;

  for (let i = 0; i < 4; i++) {
    const valveGroup = new THREE.Group();
    const valvePos = lobePositions[i]; // align with cam lobe

    // Valve stem (steel)
    const valveStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.5, 16),
      new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.1, metalness: 0.9 })
    );
    valveStem.position.set(valvePos, 0.15, 0);
    valveStem.rotation.x = Math.PI / 2;
    valveGroup.add(valveStem);

    // Valve spring (blue steel coil)
    const spring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x3366cc, roughness: 0.2, metalness: 0.6 })
    );
    spring.position.set(valvePos, 0.15 + 0.75, 0); // above valve stem
    spring.rotation.x = Math.PI / 2;
    valveGroup.add(spring);

    // Bronze guide sleeve
    const guide = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0x886633, roughness: 0.4, metalness: 0.5 })
    );
    guide.position.set(valvePos, 0.15 + 0.6, 0);
    guide.rotation.x = Math.PI / 2;
    valveGroup.add(guide);

    // Rocker arm (aluminum, pivoted)
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.05, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.3, metalness: 0.7 })
    );
    rocker.position.set(valvePos, 0.15 + 0.8, 0);
    rocker.rotation.x = Math.PI / 2;
    rocker.rotation.z = Math.PI / 4;
    valveGroup.add(rocker);

    valveTrainGroup.add(valveGroup);
  }

  // Add to scene
  scene.add(camshaftGroup);
  scene.add(valveTrainGroup);

  // Camera tweak for better framing
  camera.position.set(4, 3, 4);
  controls.target.set(0, 1, 0);
  controls.update();
}