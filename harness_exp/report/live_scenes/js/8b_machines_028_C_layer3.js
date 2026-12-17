export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const main = registry.mainStructure;
  const ground = registry.ground;
  const cab = registry.cab;
  const ladder = registry.ladder;
  const basket = registry.basket;
  const cylinder = registry.cylinder;

  // Add fine details: chrome rivets, ladder trusses, basket rails
  const rivet = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  rivet.position.set(0, 0, 0);
  cab.add(rivet);
  const truss = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  truss.position.set(0, 0, 0);
  ladder.add(truss);
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.03, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  rail.position.set(0, 0, 0);
  basket.add(rail);

  // Lighting polish: add emissive highlights and ambient occlusion
  const highlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xFF0000, emissive: 0xFF0000, emissiveIntensity: 2 })
  );
  highlight.position.set(0, 0, 0);
  cab.add(highlight);

  // Camera framing for rear view
  camera.position.set(0, 4, 12);
  controls.target.set(0, 0, 0);

  // UI Controls
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (val) => {
    const ladder = registry.ladder;
    const basket = registry.basket;
    ladder.rotation.x = -Math.PI / 2 + (val * Math.PI / 180);
    basket.rotation.x = -Math.PI / 2 + (val * Math.PI / 180);
    basket.position.set(0, 0, 0);
    basket.rotation.y = -Math.PI / 2;
  });

  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (val) => {
    const ladder = registry.ladder;
    const stage1 = ladder.children[0];
    const stage2 = ladder.children[1];
    const stage3 = ladder.children[2];
    const basket = registry.basket;
    const scale = val / 100;
    stage1.scale.set(scale, scale, scale);
    stage2.scale.set(scale, scale, scale);
    stage3.scale.set(scale, scale, scale);
    basket.scale.set(scale, scale, scale);
  });

  ui.addSlider('Turret Slew', -120, 120, 20, 5, (val) => {
    const pedestal = main.children.find(c => c instanceof THREE.Mesh && c.geometry instanceof THREE.CylinderGeometry);
    const ladder = registry.ladder;
    const cab = registry.cab;
    const angle = val * Math.PI / 180;
    pedestal.rotation.y = angle;
    ladder.rotation.y = angle;
    cab.rotation.y = angle;
  });

  ui.addToggle('Enable Emissive Lights', false, (val) => {
    const lights = registry.lights;
    lights.ambient.intensity = val ? 0.8 : 0.4;
    lights.dirLight.intensity = val ? 1.2 : 0.8;
  });

  ui.addButton('Reset Boom', () => {
    const ladder = registry.ladder;
    const basket = registry.basket;
    ladder.rotation.x = -Math.PI / 2;
    basket.rotation.x = -Math.PI / 2;
    basket.position.set(0, 0, 0);
    basket.rotation.y = -Math.PI / 2;
  });

  ui.addButton('Reset Ladder', () => {
    const ladder = registry.ladder;
    const stage1 = ladder.children[0];
    const stage2 = ladder.children[1];
    const stage3 = ladder.children[2];
    const basket = registry.basket;
    stage1.scale.set(1, 1, 1);
    stage2.scale.set(1, 1, 1);
    stage3.scale.set(1, 1, 1);
    basket.scale.set(1, 1, 1);
  });

  ui.addButton('Reset Turret', () => {
    const pedestal = main.children.find(c => c instanceof THREE.Mesh && c.geometry instanceof THREE.CylinderGeometry);
    const ladder = registry.ladder;
    const cab = registry.cab;
    pedestal.rotation.y = 0;
    ladder.rotation.y = 0;
    cab.rotation.y = 0;
  });

  return {
    update(dt, elapsed) {
      // Auto-level rescue basket on boom elevation
      const ladder = registry.ladder;
      const basket = registry.basket;
      if (ladder.rotation.x > -Math.PI / 2) {
        basket.rotation.y = -Math.PI / 2 + (ladder.rotation.x - (-Math.PI / 2)) * 0.5;
      } else {
        basket.rotation.y = -Math.PI / 2;
      }
    }
  };
}