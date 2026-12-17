export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Polish materials: add emissive glow to lightbar
  registry.lightbar.material.emissive = new THREE.Color(0x0000ff);
  registry.lightbar.material.emissiveIntensity = 0.8;

  // Add water monitor nozzle to basket
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.2, metalness: 0.8 })
  );
  nozzle.position.set(0, 0.15, 0.6);
  registry.basket.add(nozzle);
  registry.nozzle = nozzle;

  // Add ribbed texture to lockers (via geometry)
  const lockerRib = (x, z, w, h, d) => {
    const rib = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, h, d),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
    );
    rib.position.set(x, 0.5, z);
    return rib;
  };
  for (let i = 0; i < 10; i++) {
    registry.leftLocker.add(lockerRib(-2.5 + i * 0.1, 0, 0.05, 1, 0.3));
    registry.rightLocker.add(lockerRib(2.5 - i * 0.1, 0, 0.05, 1, 0.3));
  }

  // Add diamond plate texture to turntable base (via geometry)
  const diamondPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
  );
  diamondPlate.rotation.x = -Math.PI / 2;
  diamondPlate.position.set(0, 0.75, 3.5);
  registry.turntableBase.add(diamondPlate);
  registry.diamondPlate = diamondPlate;

  // Add hydraulic cylinder pistons (top and bottom)
  const piston = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.4, metalness: 0.6 })
  );
  piston.position.set(0, 0.75, 3.5);
  registry.hydraulicCylinder.add(piston);
  registry.piston = piston;

  // UI Controls
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (angle) => {
    const rad = angle * Math.PI / 180;
    registry.turntableGroup.rotation.x = rad;
    // Auto-level basket
    registry.basket.rotation.x = -rad;
  });

  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (percent) => {
    const ext = percent / 100;
    registry.ladderStage2.position.z = 3.5 + 2.5 * ext;
    registry.ladderStage3.position.z = 3.5 + 2 * ext;
  });

  ui.addSlider('Turret Slew', -120, 120, 20, 5, (angle) => {
    registry.turntableGroup.rotation.y = angle * Math.PI / 180;
  });

  // Camera framing: tighter hero 3/4 view
  camera.position.set(10, 5, 10);
  controls.target.set(0, 1, 0);

  // Optional: smooth update for animation
  return {
    update(dt, elapsed) {
      // No animation needed for now; UI controls handle all
    }
  };
}