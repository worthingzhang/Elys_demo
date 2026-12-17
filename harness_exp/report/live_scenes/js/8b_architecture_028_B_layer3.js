export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Bay lights (industrial)
  const bayLights = [];
  for (let i = 0; i < 4; i++) {
    const light = new THREE.PointLight(0x00FFFF, 2, 20);
    light.position.set(0, 5, i * 5 - 10);
    light.castShadow = true;
    scene.add(light);
    bayLights.push(light);
  }

  // Beacon masts + red lights
  const beaconMasts = [];
  for (let i = 0; i < 2; i++) {
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x8B7D6B })
    );
    mast.position.set(i * 20 - 10, 15, 0);
    scene.add(mast);
    beaconMasts.push(mast);

    const beacon = new THREE.PointLight(0xFF0000, 3, 15);
    beacon.position.set(i * 20 - 10, 20, 0);
    scene.add(beacon);
    beaconMasts.push(beacon);
  }

  // Track highlight
  const trackHighlight = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 1),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  trackHighlight.rotation.x = -Math.PI / 2;
  const track = registry.mainStructure.children.find(c => c.name === "track");
  if (track) track.add(trackHighlight);

  // Aircraft cockpit
  const cockpit = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x00FF00, emissive: 0x00FF00, emissiveIntensity: 2 })
  );
  registry.aircraft.add(cockpit);
  cockpit.position.set(0, 1, 0);

  // Door hinges
  const hinge = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.5, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x8B7D6B, metalness: 0.8 })
  );
  registry.doors.forEach((leaf, i) => {
    hinge.position.copy(leaf.position);
    hinge.position.y = 0;
    hinge.rotation.x = -Math.PI / 2;
    leaf.add(hinge);
  });

  // UI: Beacon toggle
  ui.addToggle('Beacon Lights', true, (val) => {
    beaconMasts.forEach(b => b.intensity = val ? 3 : 0);
  });

  // UI: Hinge toggle
  ui.addToggle('Door Hinges', true, (val) => {
    registry.doors.forEach(d => d.children.forEach(c => c.visible = val));
  });

  // UI: Cockpit toggle
  ui.addToggle('Cockpit Glow', true, (val) => {
    registry.aircraft.children.forEach(c => {
      if (c.userData.isCockpit) c.material.emissiveIntensity = val ? 2 : 0;
    });
  });

  // Camera pull back
  camera.position.set(0, 30, 60);
  controls.target.set(0, 0, 0);

  // Bay lights toggle
  ui.addToggle('Bay Lights', true, (val) => {
    bayLights.forEach(l => l.intensity = val ? 2 : 0);
  });

  // Ambient interior light
  const bayAmbient = new THREE.HemisphereLight(0x00FFFF, 0x000000, 0.5);
  scene.add(bayAmbient);

  return {
    update(dt, elapsed) {
      const openPercent = registry.uiState?.['Hangar Doors Open'] / 100;
      registry.doors.forEach((leaf, i) => {
        leaf.position.z = openPercent * 10;
        leaf.rotation.x = -Math.PI / 2 + (i * 0.1);
      });

      const rollout = registry.uiState?.['Aircraft Rollout'] || 0;
      registry.aircraft.position.x = rollout;

      beaconMasts.forEach((mast, i) => {
        mast.rotation.y = elapsed * 0.01 + i * 0.1;
      });
    }
  };
}