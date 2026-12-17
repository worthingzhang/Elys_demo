export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine camera for dramatic hero framing
  camera.position.set(12, 8, 10);
  controls.target.set(0, 2, 0);

  // Add muzzle plasma arc (emissive, charged state)
  const plasmaArc = new THREE.Mesh(
    new THREE.SphereGeometry(0.5, 32, 32),
    new THREE.MeshBasicMaterial({ color: 0x00ffff, emissive: 0x00ffff, emissiveIntensity: 0 })
  );
  plasmaArc.position.z = 6.5; // at barrel tip
  registry.railgunSkeleton.add(plasmaArc);
  registry.plasmaArc = plasmaArc;

  // Add trunnion axle (horizontal pivot axis)
  const trunnion = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 1.0, 32),
    new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.4, metalness: 0.8 })
  );
  trunnion.position.set(0, 0.5, 0);
  registry.railgunSkeleton.add(trunnion);
  registry.trunnion = trunnion;

  // Add recoil dampeners (4, symmetrically under turret)
  const dampenerRadius = 0.2;
  const dampenerHeight = 0.8;
  const dampenerMaterial = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.7 });

  const dampenerGroup = new THREE.Group();
  registry.dampenerGroup = dampenerGroup;

  const dampenerPositions = [
    [-2.5, -0.5, -1.5], [2.5, -0.5, -1.5],
    [-2.5, -0.5, 1.5], [2.5, -0.5, 1.5]
  ];

  for (const pos of dampenerPositions) {
    const dampener = new THREE.Mesh(
      new THREE.CylinderGeometry(dampenerRadius, dampenerRadius, dampenerHeight, 32),
      dampenerMaterial
    );
    dampener.position.set(...pos);
    dampener.rotation.x = Math.PI / 2;
    dampenerGroup.add(dampener);
  }

  registry.turretHousing.add(dampenerGroup);

  // Add glowing capacitor charge effect (emissive intensity)
  const capMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.2, metalness: 0.9 });
  registry.capGroup.children.forEach(cap => {
    cap.material = capMaterial;
  });

  // Add UI controls
  ui.addSlider('Turret Azimuth', -135, 135, 25, 5, (val) => {
    registry.turretHousing.rotation.y = THREE.MathUtils.degToRad(val);
  });

  ui.addSlider('Barrel Elevation', 5, 65, 28, 3, (val) => {
    const rad = THREE.MathUtils.degToRad(val);
    registry.railgunSkeleton.rotation.x = rad;
    registry.trunnion.rotation.x = rad;
  });

  ui.addSlider('Capacitor Charge', 0, 100, 75, 5, (val) => {
    const intensity = val / 100;
    registry.capGroup.children.forEach(cap => {
      cap.material.emissiveIntensity = intensity;
    });
    registry.plasmaArc.material.emissiveIntensity = intensity * 2;
  });

  // Optional: Return update function for smooth motion
  return {
    update(dt, elapsed) {
      // No procedural animation needed; UI controls handle all
    }
  };
}