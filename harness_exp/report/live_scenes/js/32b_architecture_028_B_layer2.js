export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Tarmac Apron Markings
  const markings = new THREE.Group();
  scene.add(markings);
  registry.markings = markings;

  // Yellow center taxiway line (striped)
  const lineGeo = new THREE.PlaneGeometry(1, 20, 1, 1);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xFFFF00, roughness: 0.8 });
  const line = new THREE.Mesh(lineGeo, lineMat);
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0, 0);
  markings.add(line);

  // Clearance stripes (left/right of centerline)
  for (let i = 0; i < 10; i++) {
    const stripe = new THREE.Mesh(lineGeo, lineMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(-5 + i * 1, 0, 0);
    markings.add(stripe);
    const stripe2 = new THREE.Mesh(lineGeo, lineMat);
    stripe2.rotation.x = -Math.PI / 2;
    stripe2.position.set(5 - i * 1, 0, 0);
    markings.add(stripe2);
  }

  // Hangar Blast Doors (4 segmented steel leaves)
  const doorGroup = new THREE.Group();
  registry.doorGroup = doorGroup;
  scene.add(doorGroup);

  const doorMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.4, metalness: 0.7 });
  const doorGeo = new THREE.BoxGeometry(2, 6, 0.5);
  const doorWidth = 2;
  const doorSpacing = 0.5;

  for (let i = 0; i < 4; i++) {
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(-6 + i * (doorWidth + doorSpacing), 3, 0);
    doorGroup.add(door);
  }

  // Door track (inlaid in ground)
  const trackGeo = new THREE.BoxGeometry(14, 0.1, 0.5);
  const trackMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9 });
  const track = new THREE.Mesh(trackGeo, trackMat);
  track.position.set(0, 0, 0);
  track.rotation.x = -Math.PI / 2;
  doorGroup.add(track);

  // Aircraft (stylized twin-engine light plane)
  const aircraft = new THREE.Group();
  registry.aircraft = aircraft;
  scene.add(aircraft);

  const fuselage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 3, 8),
    new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.6 })
  );
  fuselage.position.set(0, 0.5, 0);
  aircraft.add(fuselage);

  const wing = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC, roughness: 0.7 })
  );
  wing.position.set(0, 0.5, 2);
  aircraft.add(wing);

  const wing2 = new THREE.Mesh(wing.geometry, wing.material);
  wing2.position.set(0, 0.5, -2);
  aircraft.add(wing2);

  const engine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.3 })
  );
  engine.position.set(-1.5, 0.5, 2);
  aircraft.add(engine);

  const engine2 = new THREE.Mesh(engine.geometry, engine.material);
  engine2.position.set(-1.5, 0.5, -2);
  aircraft.add(engine2);

  // Roof Beacon Masts (twin)
  const beaconGroup = new THREE.Group();
  registry.beaconGroup = beaconGroup;
  scene.add(beaconGroup);

  const mastGeo = new THREE.CylinderGeometry(0.1, 0.1, 10, 8);
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7 });
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xFF0000, roughness: 0.2 });

  for (let i = 0; i < 2; i++) {
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.set(-10 + i * 20, 0, 0);
    beaconGroup.add(mast);

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      beaconMat
    );
    beacon.position.set(0, 10, 0);
    mast.add(beacon);
  }

  // Adjust camera for better view
  camera.position.set(15, 10, 15);
  controls.target.set(0, 5, 0);
}