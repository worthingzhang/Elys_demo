export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine Parabolic Vault Shell (replace simplified cylinder with actual parabolic curve)
  const vault = registry.mainStructure.children.find(c => c.geometry.type === 'CylinderGeometry');
  vault.geometry = new THREE.ExtrudeGeometry(
    new THREE.Shape([
      new THREE.Vector2(-10, 0),
      new THREE.Vector2(10, 0),
      new THREE.Vector2(10, 20),
      new THREE.Vector2(-10, 20)
    ]),
    { steps: 64, depth: 0.5, bevelEnabled: false }
  );
  vault.geometry.rotateX(-Math.PI / 2);
  vault.geometry.translate(0, 10, 0);
  vault.material = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.7, metalness: 0.2 });

  // Refine Arch Ribs (make them parabolic, not vertical)
  const ribs = registry.mainStructure.children.filter(c => c.geometry.type === 'BoxGeometry');
  for (let i = 0; i < 7; i++) {
    const rib = ribs[i];
    const x = i * 4 - 12;
    const y = 10 + 0.5 * Math.pow(x / 10, 2); // Parabolic curve
    rib.position.set(x, y, 0);
    rib.rotation.x = -Math.PI / 2;
    rib.geometry = new THREE.BoxGeometry(0.5, 20, 0.5);
  }

  // Add Interior Bay Lights (cool white, emissive)
  const bayLights = new THREE.Group();
  scene.add(bayLights);
  registry.bayLights = bayLights;
  const lightMat = new THREE.MeshBasicMaterial({ color: 0x00FFFF, emissive: 0x00FFFF, emissiveIntensity: 0.8 });
  for (let i = 0; i < 4; i++) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), lightMat);
    light.position.set(-5 + i * 2.5, 15, 0);
    bayLights.add(light);
  }

  // Add Roof Beacons (emissive red)
  const beacons = registry.beaconGroup.children.map(mast => mast.children[0]);
  beacons.forEach(beacon => {
    beacon.material = new THREE.MeshBasicMaterial({ color: 0xFF0000, emissive: 0xFF0000, emissiveIntensity: 1.0 });
  });

  // UI Controls
  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, (val) => {
    const doors = registry.doorGroup.children.filter(c => c.geometry.type === 'BoxGeometry');
    const offset = (val - 50) * 0.1;
    doors.forEach((door, i) => {
      door.position.x = -6 + i * 2.5 + offset * (i < 2 ? 1 : -1);
    });
  });

  ui.addToggle('Interior Bay Lights', true, (on) => {
    registry.bayLights.children.forEach(light => {
      light.material.emissiveIntensity = on ? 0.8 : 0;
    });
  });

  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, (val) => {
    registry.aircraft.position.x = val;
  });

  // Camera & Controls
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, 0);

  // Optional update for smooth motion
  return {
    update(dt, elapsed) {
      // No animation needed for now
    }
  };
}