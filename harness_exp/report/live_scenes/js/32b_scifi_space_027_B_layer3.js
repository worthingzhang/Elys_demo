export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { turretHousing, railgunSkeleton, capacitorGroup, hydraulicGroup, bearingRing } = registry;

  // Add glowing plasma busbars along rails (cyan, emissive)
  const busbarGeometry = new THREE.BoxGeometry(0.1, 0.1, 12, 8, 8);
  const busbarMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.9, emissive: 0x00ffff, emissiveIntensity: 0.5 });
  const leftBusbar = new THREE.Mesh(busbarGeometry, busbarMaterial);
  leftBusbar.position.set(-1.5, 0.1, 0);
  railgunSkeleton.add(leftBusbar);
  const rightBusbar = new THREE.Mesh(busbarGeometry, busbarMaterial);
  rightBusbar.position.set(1.5, 0.1, 0);
  railgunSkeleton.add(rightBusbar);

  // Add muzzle plasma arc (glowing cyan sphere)
  const muzzleGeometry = new THREE.SphereGeometry(0.5, 32, 32);
  const muzzleMaterial = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.9, emissive: 0x00ffff, emissiveIntensity: 0.8 });
  const muzzleArc = new THREE.Mesh(muzzleGeometry, muzzleMaterial);
  muzzleArc.position.z = 6;
  railgunSkeleton.add(muzzleArc);
  registry.muzzleArc = muzzleArc;

  // Add recoil dampeners (front of turret)
  const dampenerGeometry = new THREE.BoxGeometry(0.5, 0.5, 1, 8, 8);
  const dampenerMaterial = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.6, metalness: 0.7 });
  const dampener = new THREE.Mesh(dampenerGeometry, dampenerMaterial);
  dampener.position.set(0, 0.5, -6);
  railgunSkeleton.add(dampener);

  // Add trunnion axle caps (end caps)
  const capGeometry = new THREE.CylinderGeometry(0.25, 0.25, 0.3, 32);
  const capMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.4, metalness: 0.8 });
  const leftCap = new THREE.Mesh(capGeometry, capMaterial);
  leftCap.position.set(-1.5, 0.5, 0);
  railgunSkeleton.add(leftCap);
  const rightCap = new THREE.Mesh(capGeometry, capMaterial);
  rightCap.position.set(1.5, 0.5, 0);
  railgunSkeleton.add(rightCap);

  // Add lighting polish: spotlights on capacitors
  const spotLight = new THREE.SpotLight(0x00ffff, 0.8, 15, Math.PI / 4, 0.5);
  spotLight.position.set(0, 5, 0);
  spotLight.target.position.set(0, 0, 0);
  scene.add(spotLight);
  scene.add(spotLight.target);

  // UI Controls
  ui.addSlider('Turret Azimuth', -135, 135, 25, 5, (val) => {
    turretHousing.rotation.y = THREE.MathUtils.degToRad(val);
  });

  ui.addSlider('Barrel Elevation', 5, 65, 28, 3, (val) => {
    const rad = THREE.MathUtils.degToRad(val);
    railgunSkeleton.rotation.x = rad;
  });

  ui.addSlider('Capacitor Charge', 0, 100, 75, 5, (val) => {
    const intensity = val / 100;
    capacitorGroup.children.forEach(cap => {
      cap.material.emissiveIntensity = intensity * 0.8;
    });
    const coilEmissive = val > 50 ? 0.5 : 0;
    railgunSkeleton.children.forEach(barrel => {
      barrel.children.forEach(coil => {
        coil.material.emissiveIntensity = coilEmissive;
      });
    });
    muzzleArc.material.emissiveIntensity = val > 80 ? 1.0 : 0.2;
  });

  // Hero camera framing
  camera.position.set(15, 15, 15);
  controls.target.set(0, 4, 0);

  // Optional update loop for smooth motion
  return {
    update(dt, elapsed) {
      // No procedural animation needed for this layer
    }
  };
}