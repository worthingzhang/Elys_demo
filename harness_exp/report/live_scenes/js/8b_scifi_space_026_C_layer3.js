export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const base = registry.base;
  const climber = registry.climber;
  const tether = registry.tether;
  const beams = registry.beams;
  const discs = registry.discs;
  const lasers = registry.lasers;
  const clampPylons = registry.clampPylons;

  // Add emissive glow to tether and receiver discs
  tether.material.emissive = new THREE.Color(0x00e6ff);
  tether.material.emissiveIntensity = 1.5;
  discs.children.forEach(d => d.material.emissive = new THREE.Color(0xff0000));
  discs.children.forEach(d => d.material.emissiveIntensity = 1.2);

  // Add warning strobes on tether (pulse)
  const strobes = new THREE.Group();
  strobes.position.y = 50;
  for (let i = 0; i < 4; i++) {
    const strobe = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 2 })
    );
    strobe.position.set(
      10 * Math.cos(i * Math.PI / 2),
      50,
      10 * Math.sin(i * Math.PI / 2)
    );
    strobe.rotation.x = -Math.PI / 2;
    strobe.userData.isStrobe = true;
    strobes.add(strobe);
  }
  base.add(strobes);

  // Add runway lights on octagon edges
  const runwayLights = new THREE.Group();
  runwayLights.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 1.5 })
    );
    light.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    light.rotation.x = -Math.PI / 2;
    runwayLights.add(light);
  }
  base.add(runwayLights);

  // UI: Night Maritime Lights (already registered, but add strobe toggle)
  ui.addToggle('Tether Warning Strobes', true, (val) => {
    scene.children.forEach(c => {
      if (c.userData && c.userData.isStrobe) c.visible = val;
    });
  });

  // UI: Runway Lights
  ui.addToggle('Runway Lights', true, (val) => {
    runwayLights.children.forEach(l => l.visible = val);
  });

  // UI: Climber Altitude (already registered)
  // UI: Power Beaming Lasers (already registered)
  // UI: Night Maritime Lights (already registered)

  // Camera framing for hero view
  camera.position.set(0, 150, 0);
  controls.target.set(0, 0, 0);

  // Add subtle pulse animation to receiver discs
  const pulse = (dt) => {
    discs.children.forEach(d => {
      d.scale.set(1 + 0.1 * Math.sin(Date.now() * 0.001), 1 + 0.1 * Math.sin(Date.now() * 0.001), 1);
    });
  };

  return { update(dt, elapsed) { pulse(dt); } };
}