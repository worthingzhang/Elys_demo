export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { bunker, bearingRing, turretHousing, railgunSkeleton } = registry;

  // Add blast bulkhead vents (recessed, 8 sides)
  const ventGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.2);
  const ventMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7 });
  const ventAngle = Math.PI / 4;
  const ventRadius = 7.5;
  const ventHeight = 0.5;

  for (let i = 0; i < 8; i++) {
    const vent = new THREE.Mesh(ventGeometry, ventMaterial);
    const angle = i * ventAngle;
    vent.position.set(
      ventRadius * Math.cos(angle),
      ventHeight,
      ventRadius * Math.sin(angle)
    );
    vent.rotation.z = angle;
    bunker.add(vent);
  }

  // Add perimeter steel catwalk rail
  const railGeometry = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 32);
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.8 });
  const railSegments = 8;
  const railRadius = 7.8;
  const railHeight = 0.2;

  for (let i = 0; i < railSegments; i++) {
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    const angle = i * Math.PI / 4;
    rail.position.set(
      railRadius * Math.cos(angle),
      railHeight,
      railRadius * Math.sin(angle)
    );
    rail.rotation.z = angle;
    bunker.add(rail);
  }

  // Add copper induction coils along barrels
  const coilRadius = 0.15;
  const coilLength = 0.5;
  const coilGeometry = new THREE.CylinderGeometry(coilRadius, coilRadius, coilLength, 32);
  const coilMaterial = new THREE.MeshStandardMaterial({ color: 0xc08000, roughness: 0.3, metalness: 0.9 });

  const leftBarrel = railgunSkeleton.children[0];
  const rightBarrel = railgunSkeleton.children[1];
  const numCoils = 12;
  const spacing = 12 / numCoils;

  for (let i = 0; i < numCoils; i++) {
    const coil = new THREE.Mesh(coilGeometry, coilMaterial);
    coil.position.z = (i + 0.5) * spacing - 6;
    leftBarrel.add(coil);
    const coil2 = new THREE.Mesh(coilGeometry, coilMaterial);
    coil2.position.z = (i + 0.5) * spacing - 6;
    rightBarrel.add(coil2);
  }

  // Add capacitor banks (4 side cylinders)
  const capGeometry = new THREE.CylinderGeometry(0.8, 0.8, 2.5, 32);
  const capMaterial = new THREE.MeshStandardMaterial({ color: 0x0080ff, roughness: 0.2, metalness: 0.9 });
  const capGroup = new THREE.Group();
  turretHousing.add(capGroup);
  registry.capacitorGroup = capGroup;

  const capOffset = 3.5;
  const capPositions = [
    [capOffset, 0, 0],
    [-capOffset, 0, 0],
    [0, 0, capOffset],
    [0, 0, -capOffset]
  ];

  for (let i = 0; i < 4; i++) {
    const cap = new THREE.Mesh(capGeometry, capMaterial);
    cap.position.set(...capPositions[i]);
    cap.position.y = 1.5;
    capGroup.add(cap);
  }

  // Add hydraulic elevation cylinders (2 flanking breech)
  const hydGeometry = new THREE.CylinderGeometry(0.3, 0.3, 3, 32);
  const hydMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.7 });
  const hydGroup = new THREE.Group();
  turretHousing.add(hydGroup);
  registry.hydraulicGroup = hydGroup;

  const hydOffset = 2.5;
  const hydPositions = [
    [hydOffset, 0, 0],
    [-hydOffset, 0, 0]
  ];

  for (let i = 0; i < 2; i++) {
    const hyd = new THREE.Mesh(hydGeometry, hydMaterial);
    hyd.position.set(...hydPositions[i]);
    hyd.position.y = 1.5;
    hydGroup.add(hyd);
  }

  // Add trunnion axle (horizontal pivot for barrels)
  const axleGeometry = new THREE.CylinderGeometry(0.2, 0.2, 0.5, 32);
  const axleMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.8 });
  const axle = new THREE.Mesh(axleGeometry, axleMaterial);
  axle.position.set(0, 0.5, 0);
  railgunSkeleton.add(axle);

  // Position turret housing on bearing ring
  turretHousing.position.y = bearingRing.position.y + 0.1;
  turretHousing.position.z = 0;
  turretHousing.position.x = 0;

  // Adjust camera for better view
  camera.position.set(12, 12, 12);
  controls.target.set(0, 3, 0);
}