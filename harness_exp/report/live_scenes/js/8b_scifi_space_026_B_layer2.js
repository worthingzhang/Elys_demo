export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const base = registry.base;
  const tether = registry.tether;
  const climber = registry.climber;
  const lasers = registry.lasers;
  const clampPylons = registry.clampPylons;

  // Add climber roller clamps (hugging tether)
  const rollerClamps = new THREE.Group();
  rollerClamps.position.y = 30;
  for (let i = 0; i < 2; i++) {
    const clamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 2, 8),
      new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.1 })
    );
    clamp.position.x = i * 2;
    clamp.position.y = 1;
    rollerClamps.add(clamp);
  }
  climber.add(rollerClamps);

  // Add photovoltaic wings (receiver discs) on climber
  const receiverWings = new THREE.Group();
  receiverWings.position.y = 1;
  for (let i = 0; i < 2; i++) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 16),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.7 })
    );
    disc.rotation.z = i * Math.PI;
    disc.position.x = i * 2;
    receiverWings.add(disc);
  }
  climber.add(receiverWings);

  // Add laser emitter turrets (ground-level, aimed upward)
  const laserTurrets = new THREE.Group();
  laserTurrets.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const turret = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 3, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.7 })
    );
    turret.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    turret.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    turret.rotation.x = -Math.PI / 2;
    laserTurrets.add(turret);
  }
  base.add(laserTurrets);

  // Add laser beams (emitting from turrets to receiver wings)
  const laserBeams = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 30, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.7 })
    );
    beam.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    beam.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    beam.rotation.x = -Math.PI / 2;
    beam.position.y = 15;
    laserBeams.add(beam);
  }
  base.add(laserBeams);

  // Add runway lights (ground-level, radial)
  const runwayLights = new THREE.Group();
  runwayLights.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const light = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 1, 8),
      new THREE.MeshStandardMaterial({ color: 0xff0000, transparent: true, opacity: 0.7 })
    );
    light.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    light.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    runwayLights.add(light);
  }
  base.add(runwayLights);

  // Add tether warning strobes (vertical, near top)
  const strobes = new THREE.Group();
  strobes.position.y = 50;
  for (let i = 0; i < 4; i++) {
    const strobe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 2, 8),
      new THREE.MeshStandardMaterial({ color: 0xff0000, transparent: true, opacity: 0.7 })
    );
    strobe.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    strobe.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    strobe.position.y = 50;
    strobes.add(strobe);
  }
  base.add(strobes);

  // Register new components
  registry.laserTurrets = laserTurrets;
  registry.laserBeams = laserBeams;
  registry.runwayLights = runwayLights;
  registry.strobes = strobes;
  registry.rollerClamps = rollerClamps;
  registry.receiverWings = receiverWings;

  // UI: Climber Altitude Slider
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (val) => {
    climber.position.y = val;
  });

  // UI: Power Beaming Lasers Toggle
  ui.addToggle('Power Beaming Lasers', true, (val) => {
    for (let i = 0; i < 4; i++) {
      const beam = laserBeams.children[i];
      beam.visible = val;
    }
  });

  // UI: Night Maritime Lights Toggle
  ui.addToggle('Night Maritime Lights', false, (val) => {
    scene.background = val ? new THREE.Color(0x000022) : new THREE.Color(0x001a33);
    for (let i = 0; i < 4; i++) {
      const light = runwayLights.children[i];
      light.visible = val;
    }
    for (let i = 0; i < 4; i++) {
      const strobe = strobes.children[i];
      strobe.visible = val;
    }
  });

  // Camera adjustment for better view
  camera.position.set(0, 150, 0);
  controls.target.set(0, 0, 0);

  return { update(dt, elapsed) {} };
}