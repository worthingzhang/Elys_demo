export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground, ladder, basket, lights } = registry;
  const { ambient, dirLight } = lights;

  // Add rivets on chassis
  const rivet = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  mainStructure.children[0].add(rivet);

  // Add tire treads
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x8B0000, metalness: 0.8, roughness: 0.3 })
  );
  tire.position.set(0, 0, 0);
  mainStructure.add(tire);

  // Lightbar glow
  const lightbarGlow = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.2, 1.5),
    new THREE.MeshBasicMaterial({ color: 0xFF0000, emissive: 0xFF0000, emissiveIntensity: 1.5, transparent: true, opacity: 0.7 })
  );
  lightbarGlow.position.set(0, 1.5, 0.25);
  lightbarGlow.rotation.x = -Math.PI / 2;
  mainStructure.add(lightbarGlow);

  // Water spray nozzle
  const spray = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x0000FF, transparent: true, opacity: 0.2 })
  );
  spray.position.set(0, 0, 0.25);
  basket.add(spray);

  // UI: Lightbar Flash
  ui.addToggle('Lightbar Flash', false, (val) => {
    lightbarGlow.material.emissiveIntensity = val ? 3 : 1.5;
  });

  // UI: Nozzle Spray
  ui.addToggle('Nozzle Spray', false, (val) => {
    spray.material.opacity = val ? 0.8 : 0.2;
  });

  // UI: Zoom Toggle
  ui.addToggle('Zoom In', false, (val) => {
    camera.position.set(val ? 0 : 0, val ? 2 : 3, val ? 4 : 8);
    controls.target.set(val ? 0 : 0, val ? 0 : 0, val ? 0 : 0);
  });

  // UI: Material Toggles
  ui.addToggle('Ladder Chrome', true, (val) => {
    ladder.children.forEach(c => c.material.metalness = val ? 0.9 : 0.3);
  });
  ui.addToggle('Basket Matte', true, (val) => {
    basket.material.metalness = val ? 0.8 : 0.2;
  });
  ui.addToggle('Ground Texture', true, (val) => {
    ground.material.metalness = val ? 0.1 : 0.8;
  });

  // UI: Reset Buttons
  ui.addButton('Reset Boom', () => {
    ladder.rotation.x = 0;
    basket.rotation.x = 0;
  });
  ui.addButton('Reset Ladder', () => {
    ladder.scale.set(1, 1, 1);
  });
  ui.addButton('Reset Turret', () => {
    mainStructure.rotation.y = 0;
    ladder.rotation.y = 0;
    basket.rotation.y = 0;
  });
  ui.addButton('Reset Camera', () => {
    camera.position.set(0, 3, 8);
    controls.target.set(0, 0, 0);
  });

  // UI: Color Toggles
  ui.addToggle('Lightbar Color', true, (val) => {
    lightbar.material.color.set(val ? 0x0000FF : 0xDC143C);
  });
  ui.addToggle('Tire Color', true, (val) => {
    tire.material.color.set(val ? 0x8B0000 : 0x000000);
  });
  ui.addToggle('Ground Color', true, (val) => {
    ground.material.color.set(val ? 0x8B7355 : 0x808080);
  });
  ui.addToggle('Ambient Color', true, (val) => {
    ambient.color.set(val ? 0x404040 : 0x808080);
  });
  ui.addToggle('Directional Color', true, (val) => {
    dirLight.color.set(val ? 0xFFFFFF : 0x0000FF);
  });

  // UI: Light Intensity
  ui.addToggle('Ambient Light', true, (val) => {
    ambient.intensity = val ? 1 : 0;
  });
  ui.addToggle('Directional Light', true, (val) => {
    dirLight.intensity = val ? 1 : 0;
  });
}