export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Tarmac apron with yellow taxiway line and stripes
  const tarmac = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x3B3B3B, metalness: 0.1, roughness: 0.8 })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.y = 0;
  tarmac.userData.isGround = true;
  scene.add(tarmac);
  registry.tarmac = tarmac;

  // Yellow centerline and stripes
  const centerline = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 1, 100),
    new THREE.MeshBasicMaterial({ color: 0xFFD700, side: THREE.DoubleSide })
  );
  centerline.rotation.x = -Math.PI / 2;
  centerline.position.y = 0;
  centerline.position.z = 0;
  tarmac.add(centerline);

  // Add stripes
  const stripe = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 1, 10),
    new THREE.MeshBasicMaterial({ color: 0xFFD700, side: THREE.DoubleSide })
  );
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.y = 0;
  stripe.position.z = 0;
  tarmac.add(stripe);

  // Hangar doors (4 segmented steel leaves)
  const doorLeaves = [];
  const doorWidth = 10;
  const doorHeight = 5;
  const doorThickness = 0.5;
  const doorMaterial = new THREE.MeshStandardMaterial({ color: 0x87CEEB, metalness: 0.8, roughness: 0.6 });

  for (let i = 0; i < 4; i++) {
    const leaf = new THREE.Mesh(
      new THREE.BoxGeometry(doorWidth, doorHeight, doorThickness),
      doorMaterial
    );
    leaf.position.y = 0;
    leaf.position.z = 0;
    leaf.position.x = i * 2.5 - 10; // Centered at -10, 0, 0
    leaf.rotation.x = -Math.PI / 2;
    leaf.userData.isDoor = true;
    doorLeaves.push(leaf);
    registry.doors = registry.doors || [];
    registry.doors.push(leaf);
  }

  // Add doors to front track
  const track = registry.mainStructure.children.find(c => c.name === "track");
  if (track) {
    for (let i = 0; i < 4; i++) {
      const leaf = doorLeaves[i];
      leaf.position.z = 0;
      leaf.position.x = i * 2.5 - 10;
      leaf.position.y = 0;
      leaf.rotation.x = -Math.PI / 2;
      track.add(leaf);
    }
  }

  // Operations annex (2-story glass facade)
  const annex = registry.operationsAnnex;
  const annexWall = new THREE.Mesh(
    new THREE.BoxGeometry(10, 5, 5),
    new THREE.MeshStandardMaterial({ color: 0x8B7D6B, metalness: 0.2, roughness: 0.8 })
  );
  annexWall.position.y = 0;
  annexWall.position.z = 30;
  annex.add(annexWall);

  const annexGlass = new THREE.Mesh(
    new THREE.BoxGeometry(10, 5, 5),
    new THREE.MeshBasicMaterial({ color: 0x444444, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  annexGlass.position.y = 0;
  annexGlass.position.z = 30;
  annex.add(annexGlass);

  // Aircraft (stylized twin-engine)
  const aircraft = new THREE.Group();
  aircraft.position.y = 0;
  aircraft.position.z = 0;
  aircraft.position.x = 0;
  aircraft.userData.isAircraft = true;
  registry.aircraft = aircraft;

  const fuselage = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 2, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
  );
  fuselage.rotation.x = -Math.PI / 2;
  aircraft.add(fuselage);

  const wing = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.7 })
  );
  wing.rotation.x = -Math.PI / 2;
  wing.position.x = 5;
  aircraft.add(wing);

  const engine = new THREE.Mesh(
    new THREE.SphereGeometry(1, 4, 4),
    new THREE.MeshStandardMaterial({ color: 0x00FF00, metalness: 0.5, roughness: 0.6 })
  );
  engine.position.x = 3;
  engine.position.z = 1;
  aircraft.add(engine);

  const engine2 = new THREE.Mesh(
    new THREE.SphereGeometry(1, 4, 4),
    new THREE.MeshStandardMaterial({ color: 0x00FF00, metalness: 0.5, roughness: 0.6 })
  );
  engine2.position.x = -3;
  engine2.position.z = 1;
  aircraft.add(engine2);

  // Add aircraft to scene
  scene.add(aircraft);

  // UI Controls
  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, (val) => {
    const openPercent = val / 100;
    for (let i = 0; i < 4; i++) {
      const leaf = doorLeaves[i];
      leaf.position.z = openPercent * 10;
    }
  });

  ui.addToggle('Interior Bay Lights', true, (val) => {
    const lights = registry.lights;
    lights.ambient.intensity = val ? 0.8 : 0.2;
    lights.sun.intensity = val ? 1 : 0.3;
  });

  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, (val) => {
    registry.aircraft.position.x = val;
  });

  return { update: () => {} };
}