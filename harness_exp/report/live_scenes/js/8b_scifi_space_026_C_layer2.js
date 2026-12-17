export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const base = registry.base;
  const tether = registry.tether;
  const climber = registry.climber;
  const lasers = registry.lasers;
  const clampPylons = registry.clampPylons;

  // Center climber on tether axis
  climber.position.set(0, 30, 0);

  // Add receiver discs under wings
  const discs = new THREE.Group();
  discs.position.y = 1;
  for (let i = 0; i < 2; i++) {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xff0000, transparent: true, opacity: 0.7 })
    );
    disc.rotation.z = i * Math.PI;
    disc.position.x = i * 2;
    discs.add(disc);
  }
  climber.add(discs);

  // Add laser beams from turrets to receiver discs
  const beams = new THREE.Group();
  beams.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.7 })
    );
    beam.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    beam.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    beam.rotation.x = -Math.PI / 2;
    beams.add(beam);
  }
  base.add(beams);

  // Register components
  registry.beams = beams;
  registry.discs = discs;

  // UI: Climber Altitude
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (val) => {
    climber.position.y = val;
  });

  // UI: Power Beaming Lasers
  ui.addToggle('Power Beaming Lasers', true, (val) => {
    beams.visible = val;
  });

  // UI: Night Maritime Lights
  ui.addToggle('Night Maritime Lights', false, (val) => {
    scene.background = val ? new THREE.Color(0x000022) : new THREE.Color(0x001a33);
    const lights = scene.children.filter(c => c instanceof THREE.DirectionalLight);
    lights.forEach(l => l.intensity = val ? 0.0 : 1.2);
  });

  // Camera framing
  camera.position.set(0, 120, 0);
  controls.target.set(0, 0, 0);

  return { update(dt, elapsed) {} };
}