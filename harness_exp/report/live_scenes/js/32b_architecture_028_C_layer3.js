export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine materials and add emissive lighting for interior bay lights and beacons
  const bayLightMaterial = new THREE.MeshBasicMaterial({ color: 0x00FFFF, emissive: 0x00FFFF, emissiveIntensity: 0.8 });
  const beaconMaterial = new THREE.MeshBasicMaterial({ color: 0xFF0000, emissive: 0xFF0000, emissiveIntensity: 1.0 });

  // Add interior bay lights (4 fixtures on ceiling)
  const bayLights = new THREE.Group();
  registry.bayLights = bayLights;
  registry.vaultGroup.add(bayLights);

  for (let i = 0; i < 4; i++) {
    const light = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.5, 0.5),
      bayLightMaterial
    );
    light.position.set(i * 4 - 6, 7, 0);
    bayLights.add(light);
  }

  // Add beacon lights on top of masts
  const beaconLights = new THREE.Group();
  registry.beaconLights = beaconLights;
  registry.beaconGroup.add(beaconLights);

  for (let i = 0; i < 2; i++) {
    const light = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      beaconMaterial
    );
    light.position.set(i === 0 ? -10 : 10, 10, 0);
    beaconLights.add(light);
  }

  // Add ground shadow for tarmac markings (optional visual polish)
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.1 });
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(25, 25),
    shadowMaterial
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.1;
  scene.add(shadow);

  // UI Controls
  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, (value) => {
    const doorWidth = 2.5;
    const offset = (value / 100) * 10; // Max open = 10 units
    for (let i = 0; i < 4; i++) {
      const door = registry.doorGroup.children[i];
      door.position.x = i * doorWidth - 4.5 + (i < 2 ? -offset : offset);
    }
  });

  ui.addToggle('Interior Bay Lights', true, (on) => {
    registry.bayLights.children.forEach(light => {
      light.material.emissiveIntensity = on ? 0.8 : 0;
    });
  });

  ui.addToggle('Roof Beacons', true, (on) => {
    registry.beaconLights.children.forEach(light => {
      light.material.emissiveIntensity = on ? 1.0 : 0;
    });
  });

  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, (value) => {
    registry.aircraftGroup.position.x = value;
  });

  // Refine camera for hero 3/4 view
  camera.position.set(10, 12, 15);
  controls.target.set(0, 5, 0);

  // Optional: Return update function for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: Add subtle pulsing to beacon lights
      const time = elapsed * 0.1;
      registry.beaconLights.children.forEach(light => {
        light.material.emissiveIntensity = 1.0 + 0.2 * Math.sin(time);
      });
    }
  };
}