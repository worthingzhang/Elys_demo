export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine Parabolic Vault Shell (true parabola)
  const vaultGroup = new THREE.Group();
  registry.vaultGroup = vaultGroup;
  registry.mainStructure.add(vaultGroup);

  // Create parabolic curve (y = 0.05 * x²) from x=-12 to x=12, height ~7m
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-12, 0, 0),
    new THREE.Vector3(-8, 0.5, 0),
    new THREE.Vector3(-4, 2, 0),
    new THREE.Vector3(0, 7, 0),
    new THREE.Vector3(4, 2, 0),
    new THREE.Vector3(8, 0.5, 0),
    new THREE.Vector3(12, 0, 0)
  ]);
  const curveGeometry = new THREE.TubeGeometry(curve, 64, 0.1, 8, false);
  const vaultMaterial = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.7, metalness: 0.2 });
  const vaultMesh = new THREE.Mesh(curveGeometry, vaultMaterial);
  vaultMesh.rotation.x = -Math.PI / 2;
  vaultMesh.position.y = 0; // Ground level
  vaultGroup.add(vaultMesh);

  // Refine External Arch Ribs (curved to follow parabola)
  const ribMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.6, metalness: 0.3 });
  for (let i = 0; i < 7; i++) {
    const x = i * 4 - 12;
    const y = 0.05 * x * x; // Parabola height
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 20, 0.5),
      ribMaterial
    );
    rib.position.set(x, y, 0);
    rib.rotation.x = -Math.PI / 2;
    vaultGroup.add(rib);
  }

  // Add Tarmac Apron Markings (yellow centerline and clearance stripes)
  const tarmacMarkings = new THREE.Group();
  registry.tarmacMarkings = tarmacMarkings;
  scene.add(tarmacMarkings);

  // Yellow centerline (along X-axis, from -12 to 12)
  const lineGeometry = new THREE.BufferGeometry();
  const linePositions = [];
  for (let x = -12; x <= 12; x += 0.5) {
    linePositions.push(x, 0, 0);
  }
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0xFFFF00 });
  const centerLine = new THREE.Line(lineGeometry, lineMaterial);
  tarmacMarkings.add(centerLine);

  // Clearance stripes (parallel to centerline, offset ±2m in Z)
  for (let i = 0; i < 2; i++) {
    const offsetZ = (i === 0 ? -2 : 2);
    const stripeGeometry = new THREE.BufferGeometry();
    const stripePositions = [];
    for (let x = -12; x <= 12; x += 0.5) {
      stripePositions.push(x, 0, offsetZ);
    }
    stripeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(stripePositions, 3));
    const stripe = new THREE.Line(stripeGeometry, lineMaterial);
    tarmacMarkings.add(stripe);
  }

  // Add Hangar Blast Doors (4 segmented steel leaves)
  const doorGroup = new THREE.Group();
  registry.doorGroup = doorGroup;
  vaultGroup.add(doorGroup);

  const doorMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4, metalness: 0.6 });
  const doorWidth = 2.5;
  const doorHeight = 8;
  const doorDepth = 0.3;

  for (let i = 0; i < 4; i++) {
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, doorDepth),
      doorMaterial
    );
    door.position.set(i * doorWidth - 4.5, 0, 0); // Centered, spaced
    doorGroup.add(door);
  }

  // Add Operations Annex Details (glazed windows, roof)
  const annex = registry.annex;
  const windowMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.3 });
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x999999 });

  // Add windows (2x2 grid on front face)
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 2; j++) {
      const window = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        windowMaterial
      );
      window.position.set(12 + (i * 2 - 1), 2 + (j * 2 - 1), 0);
      window.rotation.y = Math.PI;
      annex.add(window);
    }
  }

  // Add flat roof
  const roof = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 4),
    roofMaterial
  );
  roof.position.set(12, 4, 0);
  roof.rotation.x = -Math.PI / 2;
  annex.add(roof);

  // Add Twin Roof Beacon Masts
  const beaconGroup = new THREE.Group();
  registry.beaconGroup = beaconGroup;
  vaultGroup.add(beaconGroup);

  const beaconMaterial = new THREE.MeshStandardMaterial({ color: 0x000000 });
  for (let i = 0; i < 2; i++) {
    const mast = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 10, 0.2),
      beaconMaterial
    );
    mast.position.set(i === 0 ? -10 : 10, 5, 0);
    beaconGroup.add(mast);
  }

  // Add Stylized Aircraft (centered inside hangar)
  const aircraftGroup = new THREE.Group();
  registry.aircraftGroup = aircraftGroup;
  vaultGroup.add(aircraftGroup);

  // Simplified aircraft: fuselage + wings + tail
  const fuselage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 4, 16),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC })
  );
  fuselage.position.set(0, 0.5, 0);
  aircraftGroup.add(fuselage);

  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC })
  );
  wing.position.set(0, 0.5, 2);
  aircraftGroup.add(wing);

  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC })
  );
  tail.position.set(0, 0.5, -2);
  aircraftGroup.add(tail);

  // Adjust camera for better framing
  camera.position.set(15, 10, 15);
  controls.target.set(0, 5, 0);
}