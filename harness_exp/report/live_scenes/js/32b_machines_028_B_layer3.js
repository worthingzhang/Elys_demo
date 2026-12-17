export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const turntableBase = registry.turntableBase;
  const ladderGroup = registry.ladderGroup;
  const basket = registry.basket;
  const ladderStage1 = registry.ladderStage1;
  const ladderStage2 = registry.ladderStage2;
  const ladderStage3 = registry.ladderStage3;
  const lightbar = registry.lightbar;
  const hydraulicCylinder1 = registry.hydraulicCylinder1;
  const hydraulicCylinder2 = registry.hydraulicCylinder2;

  // Polish materials: add emissive glow to lightbar
  lightbar.material.emissive = new THREE.Color(0x0000ff);
  lightbar.material.emissiveIntensity = 0.8;

  // Add chrome trim to cab windows
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.9 });
  const cabWindows = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.4, 1.4),
    chromeMat
  );
  cabWindows.position.set(-2.5, 1.25, 0);
  registry.cab.add(cabWindows);

  // Add diamond plate texture to turntable base (simulated via material)
  turntableBase.material.roughness = 0.2;
  turntableBase.material.metalness = 0.9;

  // Add ladder rungs (simulated with horizontal bars)
  const rungMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 });
  for (let i = 0; i < 5; i++) {
    const rung = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.05, 1.2),
      rungMat
    );
    rung.position.set(0, 0.25 + i * 0.4, 0.75);
    ladderGroup.add(rung);
  }

  // Hero camera framing
  camera.position.set(12, 8, 15);
  controls.target.set(0, 1, 0);

  // UI Controls
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (angle) => {
    const rad = angle * Math.PI / 180;
    ladderGroup.rotation.x = -rad;
    basket.rotation.x = rad; // Auto-level basket
    basket.rotation.z = 0;
    // Adjust hydraulic cylinders for elevation
    const lift = Math.sin(rad) * 2.5;
    hydraulicCylinder1.position.y = 1.0 + lift;
    hydraulicCylinder2.position.y = 1.0 + lift;
  });

  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (percent) => {
    const ext = percent * 0.01;
    ladderStage2.position.z = 1.0 + ext * 0.5;
    ladderStage3.position.z = 0.75 + ext * 0.3;
  });

  ui.addSlider('Turret Slew', -120, 120, 20, 5, (angle) => {
    const rad = angle * Math.PI / 180;
    turntableBase.rotation.y = rad;
    ladderGroup.rotation.y = rad;
    basket.rotation.y = rad;
  });

  // Optional update function for smooth motion
  return {
    update(dt, elapsed) {
      // Optional: animate lightbar flicker
      const time = elapsed * 0.01;
      lightbar.material.emissiveIntensity = 0.8 + 0.3 * Math.sin(time * 2);
    }
  };
}