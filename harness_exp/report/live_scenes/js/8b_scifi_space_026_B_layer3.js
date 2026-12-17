export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const base = registry.base;
  const climber = registry.climber;
  const tether = registry.tether;
  const receiverWings = registry.receiverWings;
  const rollerClamps = registry.rollerClamps;
  const laserTurrets = registry.laserTurrets;
  const laserBeams = registry.laserBeams;
  const runwayLights = registry.runwayLights;
  const strobes = registry.strobes;

  // Add emissive glow to tether and receiver wings
  tether.material.emissive = new THREE.Color(0x00e6ff);
  tether.material.emissiveIntensity = 1.5;
  receiverWings.children.forEach(disc => {
    disc.material.emissive = new THREE.Color(0x00ff00);
    disc.material.emissiveIntensity = 2.0;
  });

  // Add metallic sheen to roller clamps
  rollerClamps.children.forEach(clamp => {
    clamp.material.metalness = 0.95;
    clamp.material.roughness = 0.1;
  });

  // Add laser turret glow
  laserTurrets.children.forEach(turret => {
    turret.material.emissive = new THREE.Color(0x00ff00);
    turret.material.emissiveIntensity = 1.0;
  });

  // Add ambient occlusion + rim lighting for sci-fi drama
  const ambient = new THREE.AmbientLight(0x333333, 0.5);
  scene.add(ambient);

  // Add directional rim light for edge glow
  const rimLight = new THREE.DirectionalLight(0x00ff00, 0.8);
  rimLight.position.set(0, 100, 0);
  rimLight.castShadow = true;
  rimLight.shadow.mapSize.set(2048, 2048);
  scene.add(rimLight);

  // Add camera framing for dramatic equatorial view
  camera.position.set(0, 180, 0);
  controls.target.set(0, 0, 0);

  // UI: Add "Toggle Tether Warning Strobes" (already exists, but ensure it's wired)
  ui.addToggle('Night Maritime Lights', false, (val) => {
    scene.background = val ? new THREE.Color(0x000022) : new THREE.Color(0x001a33);
    runwayLights.children.forEach(light => light.visible = val);
    strobes.children.forEach(strobe => strobe.visible = val);
  });

  // UI: Add "Animate Climber" button (smooth vertical motion)
  ui.addButton('Animate Climber', () => {
    const targetY = 50; // top of scene
    const steps = 100;
    const stepY = (targetY - climber.position.y) / steps;
    for (let i = 0; i < steps; i++) {
      climber.position.y += stepY;
      renderer.render(scene, camera);
      controls.update();
      renderer.render(scene, camera);
    }
  });

  // UI: Add "Toggle Climber Wings" (for visual flair)
  ui.addToggle('Climber Wings Active', true, (val) => {
    receiverWings.children.forEach(disc => disc.visible = val);
  });

  // UI: Add "Toggle Roller Clamps" (for mechanical reveal)
  ui.addToggle('Show Roller Clamps', true, (val) => {
    rollerClamps.visible = val;
  });

  // Add subtle motion to climber wings (for animation)
  const updateClimberWings = () => {
    receiverWings.children.forEach((disc, i) => {
      disc.rotation.z = i * Math.PI;
      disc.rotation.x = Math.sin(Date.now() * 0.001) * 0.1;
    });
  };

  // Add update loop for wing motion
  return { update(dt, elapsed) {
    updateClimberWings();
  } };
}