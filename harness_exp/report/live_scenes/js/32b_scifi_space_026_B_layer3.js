export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const baseGroup = registry.mainStructure;
  const tetherRibbon = registry.tetherRibbon;
  const climber = registry.climber;
  const laserTurrets = registry.laserTurrets;
  const ground = registry.ground;

  // Refine Tether Ribbon: Add glow & emissive
  tetherRibbon.material = new THREE.MeshStandardMaterial({
    color: 0x00ffff,
    roughness: 0.1,
    metalness: 0.8,
    transparent: true,
    opacity: 0.8,
    emissive: 0x00ffff,
    emissiveIntensity: 0.5
  });

  // Add Tether Warning Strobes (Top & Bottom)
  const strobeGeo = new THREE.SphereGeometry(0.1, 16, 16);
  const strobeMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.0 });
  const topStrobe = new THREE.Mesh(strobeGeo, strobeMat);
  topStrobe.position.set(0, 10, 0);
  const bottomStrobe = new THREE.Mesh(strobeGeo, strobeMat);
  bottomStrobe.position.set(0, 0, 0);
  baseGroup.add(topStrobe, bottomStrobe);
  registry.topStrobe = topStrobe;
  registry.bottomStrobe = bottomStrobe;

  // Add Runway Lights (Octagonal Base Perimeter)
  const lightGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 0.8 });
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const x = Math.cos(angle) * 9.5;
    const z = Math.sin(angle) * 9.5;
    const light = new THREE.Mesh(lightGeo, lightMat);
    light.position.set(x, 0.1, z);
    baseGroup.add(light);
  }

  // Add Laser Beams (Translucent Emerald)
  const beamGeo = new THREE.CylinderGeometry(0.05, 0.05, 10, 16);
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x00aa00, transparent: true, opacity: 0.5, emissive: 0x00aa00, emissiveIntensity: 0.7 });
  const beams = [];
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, 0, 0);
    beam.visible = false;
    beam.userData.index = i;
    baseGroup.add(beam);
    beams.push(beam);
  }
  registry.laserBeams = beams;

  // UI Controls
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (val) => {
    climber.position.y = val;
    // Update laser beam angles
    for (let i = 0; i < 4; i++) {
      const turret = laserTurrets.children[i * 2]; // Turret mesh
      const angle = i * Math.PI / 2;
      const x = Math.cos(angle) * 9;
      const z = Math.sin(angle) * 9;
      const dx = 0 - x;
      const dz = 0 - z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const angleToClimber = Math.atan2(climber.position.y - 0.1, dist);
      turret.rotation.x = -angleToClimber;
      // Update beam position
      if (registry.laserBeams[i].visible) {
        registry.laserBeams[i].position.set(x, 0.1, z);
        registry.laserBeams[i].rotation.set(0, 0, angle);
        registry.laserBeams[i].scale.set(1, (climber.position.y - 0.1) / 10, 1);
      }
    }
  });

  ui.addToggle('Power Beaming Lasers', true, (on) => {
    for (let i = 0; i < 4; i++) {
      registry.laserBeams[i].visible = on;
    }
  });

  ui.addToggle('Night Maritime Lights', false, (on) => {
    if (on) {
      scene.background = new THREE.Color(0x00001a);
      registry.lights.ambient.color.set(0x000033);
      registry.lights.directional.color.set(0x0000ff);
      registry.lights.directional.intensity = 0.5;
      registry.topStrobe.material.emissiveIntensity = 2.0;
      registry.bottomStrobe.material.emissiveIntensity = 2.0;
      for (let i = 0; i < 8; i++) {
        const light = baseGroup.children.find(obj => obj.position.length() > 9 && obj.material.emissive);
        if (light) light.material.emissiveIntensity = 1.5;
      }
    } else {
      scene.background = new THREE.Color(0x1a2a6c);
      registry.lights.ambient.color.set(0x88aaff);
      registry.lights.directional.color.set(0xffffff);
      registry.lights.directional.intensity = 1.2;
      registry.topStrobe.material.emissiveIntensity = 0.5;
      registry.bottomStrobe.material.emissiveIntensity = 0.5;
      for (let i = 0; i < 8; i++) {
        const light = baseGroup.children.find(obj => obj.position.length() > 9 && obj.material.emissive);
        if (light) light.material.emissiveIntensity = 0.8;
      }
    }
  });

  // Hero Camera Framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, 0);

  // Optional: Smooth update for strobes
  return {
    update(dt, elapsed) {
      const t = elapsed * 0.1;
      registry.topStrobe.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t);
      registry.bottomStrobe.material.emissiveIntensity = 0.5 + 0.5 * Math.cos(t);
    }
  };
}