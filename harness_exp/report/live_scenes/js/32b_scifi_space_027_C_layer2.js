export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Extend twin electromagnetic accelerator barrels to full length
  const barrelLength = 12;
  const barrelRadius = 0.3;
  const barrelOffset = 1.5;

  // Replace existing short barrels with long ones
  const leftBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLength, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.8 })
  );
  leftBarrel.position.set(-barrelOffset, 0, 0);
  registry.railgunSkeleton.children[0].parent.remove(registry.railgunSkeleton.children[0]);
  registry.railgunSkeleton.add(leftBarrel);

  const rightBarrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelRadius, barrelRadius, barrelLength, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.8 })
  );
  rightBarrel.position.set(barrelOffset, 0, 0);
  registry.railgunSkeleton.children[1].parent.remove(registry.railgunSkeleton.children[1]);
  registry.railgunSkeleton.add(rightBarrel);

  // Add exposed copper induction coils along both rails
  const coilRadius = 0.15;
  const coilHeight = 0.2;
  const coilSpacing = 1.0;
  const numCoils = Math.floor(barrelLength / coilSpacing);

  const leftCoils = new THREE.Group();
  const rightCoils = new THREE.Group();

  for (let i = 0; i < numCoils; i++) {
    const coil = new THREE.Mesh(
      new THREE.CylinderGeometry(coilRadius, coilRadius, coilHeight, 32),
      new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.3, metalness: 0.9 })
    );
    coil.position.z = (i + 0.5) * coilSpacing - barrelLength / 2;
    leftCoils.add(coil.clone());
    rightCoils.add(coil.clone());
  }

  leftCoils.position.x = -barrelOffset;
  rightCoils.position.x = barrelOffset;
  registry.railgunSkeleton.add(leftCoils);
  registry.railgunSkeleton.add(rightCoils);
  registry.leftCoils = leftCoils;
  registry.rightCoils = rightCoils;

  // Add high-voltage capacitor banks (4 angled side banks)
  const capRadius = 0.8;
  const capHeight = 2.5;
  const capMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.2, metalness: 0.9 });

  const capGroup = new THREE.Group();
  registry.capGroup = capGroup;

  const capPositions = [
    [-3, 0, 3], [3, 0, 3], [-3, 0, -3], [3, 0, -3]
  ];
  const capRotations = [
    [0, Math.PI/4, 0], [0, -Math.PI/4, 0], [0, -Math.PI/4, 0], [0, Math.PI/4, 0]
  ];

  for (let i = 0; i < 4; i++) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(capRadius, capRadius, capHeight, 32),
      capMaterial
    );
    cap.position.set(...capPositions[i]);
    cap.rotation.set(...capRotations[i]);
    capGroup.add(cap);
  }

  registry.turretHousing.add(capGroup);

  // Add twin hydraulic elevation cylinders flanking breech
  const hydRadius = 0.3;
  const hydLength = 2.0;
  const hydMaterial = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.4, metalness: 0.7 });

  const hydGroup = new THREE.Group();
  registry.hydGroup = hydGroup;

  const hydPositions = [
    [-2.5, 0, 0], [2.5, 0, 0]
  ];
  const hydRotations = [
    [0, 0, Math.PI/2], [0, 0, Math.PI/2]
  ];

  for (let i = 0; i < 2; i++) {
    const hyd = new THREE.Mesh(
      new THREE.CylinderGeometry(hydRadius, hydRadius, hydLength, 32),
      hydMaterial
    );
    hyd.position.set(...hydPositions[i]);
    hyd.rotation.set(...hydRotations[i]);
    hydGroup.add(hyd);
  }

  registry.railgunSkeleton.add(hydGroup);

  // Add perimeter steel catwalk rail on bunker
  const catwalkRadius = 7.8;
  const catwalkHeight = 0.3;
  const catwalkMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.8 });

  const catwalk = new THREE.Mesh(
    new THREE.TorusGeometry(catwalkRadius, catwalkHeight, 32, 64),
    catwalkMaterial
  );
  catwalk.position.y = 3.0;
  registry.bunker.add(catwalk);
  registry.catwalk = catwalk;

  // Add blast bulkhead vents (recessed, 8 total)
  const ventRadius = 0.5;
  const ventDepth = 0.2;
  const ventMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7, metalness: 0.3 });

  const ventGroup = new THREE.Group();
  registry.ventGroup = ventGroup;

  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const x = Math.cos(angle) * 7.0;
    const z = Math.sin(angle) * 7.0;
    const vent = new THREE.Mesh(
      new THREE.CylinderGeometry(ventRadius, ventRadius, ventDepth, 32),
      ventMaterial
    );
    vent.position.set(x, 0.1, z);
    vent.rotation.x = Math.PI / 2;
    ventGroup.add(vent);
  }

  registry.bunker.add(ventGroup);

  // Adjust camera for better framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 2, 0);
}