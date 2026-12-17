export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const baseGroup = registry.mainStructure;
  const tetherRibbon = registry.tetherRibbon;
  const climber = registry.climber;
  const turrets = registry.turrets;

  // Polish: Add emissive glow to tether ribbon
  tetherRibbon.material.emissive = new THREE.Color(0x00ffff);
  tetherRibbon.material.emissiveIntensity = 0.8;

  // Add warning strobes on tether well (top of ribbon)
  const strobe = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5 })
  );
  strobe.position.set(0, 12, 0);
  baseGroup.add(strobe);
  registry.strobe = strobe;

  // Add runway lights on base plate (4 corners)
  const lightGeo = new THREE.SphereGeometry(0.1, 8, 8);
  const lightMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 0.5 });
  const cornerLights = [
    [9, 0.1, 9],
    [9, 0.1, -9],
    [-9, 0.1, -9],
    [-9, 0.1, 9]
  ];
  cornerLights.forEach(pos => {
    const light = new THREE.Mesh(lightGeo, lightMat);
    light.position.set(pos[0], pos[1], pos[2]);
    baseGroup.add(light);
  });

  // UI: Climber Altitude Slider
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (val) => {
    climber.position.y = val;
    // Update turret angles to track climber
    turrets.children.forEach(turret => {
      const dx = climber.position.x - turret.position.x;
      const dz = climber.position.z - turret.position.z;
      const dy = climber.position.y - turret.position.y;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const angle = Math.atan2(dy, dist);
      turret.rotation.x = angle;
      turret.rotation.z = Math.atan2(dz, dx);
    });
  });

  // UI: Power Beaming Lasers Toggle
  ui.addToggle('Power Beaming Lasers', true, (on) => {
    if (on) {
      // Create laser beams (translucent emerald lines)
      const laserMat = new THREE.MeshBasicMaterial({ color: 0x008000, transparent: true, opacity: 0.6 });
      const laserGeo = new THREE.PlaneGeometry(0.1, 0.1);
      turrets.children.forEach(turret => {
        const beam = new THREE.Mesh(laserGeo, laserMat);
        beam.position.copy(turret.position);
        beam.rotation.copy(turret.rotation);
        beam.scale.set(0.1, 10, 0.1);
        beam.lookAt(climber.position);
        beam.position.lerp(climber.position, 0.5);
        beam.userData.isLaser = true;
        baseGroup.add(beam);
      });
    } else {
      baseGroup.children.forEach(child => {
        if (child.userData.isLaser) baseGroup.remove(child);
      });
    }
  });

  // UI: Night Maritime Lights Toggle
  ui.addToggle('Night Maritime Lights', false, (on) => {
    if (on) {
      scene.background = new THREE.Color(0x000022);
      registry.lights.ambient.color.set(0x000088);
      registry.lights.directional.color.set(0x0000ff);
      registry.lights.directional.intensity = 0.5;
      // Enable strobe and corner lights
      strobe.material.emissiveIntensity = 2.0;
      baseGroup.children.forEach(child => {
        if (child.material && child.material.emissive) {
          child.material.emissiveIntensity = 1.0;
        }
      });
    } else {
      scene.background = new THREE.Color(0x1a2a6c);
      registry.lights.ambient.color.set(0x88aaff);
      registry.lights.directional.color.set(0xffffff);
      registry.lights.directional.intensity = 1.2;
      strobe.material.emissiveIntensity = 1.5;
      baseGroup.children.forEach(child => {
        if (child.material && child.material.emissive) {
          child.material.emissiveIntensity = 0.5;
        }
      });
    }
  });

  // Reframe camera for better hero view
  camera.position.set(18, 18, 18);
  controls.target.set(0, 5, 0);

  // Optional: Return update function for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: Pulse strobe light
      if (registry.strobe) {
        registry.strobe.material.emissiveIntensity = 1.5 + 0.5 * Math.sin(elapsed * 0.5);
      }
    }
  };
}