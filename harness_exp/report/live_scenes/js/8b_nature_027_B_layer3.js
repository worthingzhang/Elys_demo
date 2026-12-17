export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Water glow for wet season
  const waterGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 12, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x00FF00, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
  );
  waterGlow.rotation.x = -Math.PI / 2;
  waterGlow.position.set(0, 0, -10);
  registry.waterhole.add(waterGlow);
  registry.waterGlow = waterGlow;

  // Sun flare behind crown
  const sunFlare = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xFFA500, transparent: true, opacity: 0.8, side: THREE.DoubleSide })
  );
  sunFlare.rotation.x = -Math.PI / 2;
  sunFlare.position.set(0, 15, 20);
  scene.add(sunFlare);
  registry.sunFlare = sunFlare;

  // Camera orbit target to crown apex
  controls.target.set(0, 12, 0);

  // UI: Water Depth Toggle
  ui.addToggle('Water Depth', false, (val) => {
    registry.waterGlow.visible = val;
    registry.waterhole.children[0].material.opacity = val ? 0.8 : 0.2;
  });

  // UI: Sun Intensity Slider
  ui.addSlider('Sun Intensity', 0.1, 2.0, 1.0, 0.1, (val) => {
    registry.sunFlare.material.opacity = val;
    registry.lights.dirLight.intensity = val * 1.5;
  });

  // UI: Bark Texture Toggle
  ui.addToggle('Bark Texture', true, (val) => {
    registry.trunk.children[0].material.metalness = val ? 0.2 : 0.0;
    registry.trunk.children[0].material.roughness = val ? 0.9 : 0.5;
  });

  // UI: Crown Branch Glow Toggle
  ui.addToggle('Branch Glow', false, (val) => {
    registry.crown.children.forEach(bough => {
      bough.material.emissive = val ? new THREE.Color(0x808080) : new THREE.Color(0x000000);
      bough.material.emissiveIntensity = val ? 0.5 : 0;
    });
  });

  // UI: Camera Zoom Toggle
  ui.addToggle('Camera Zoom', false, (val) => {
    camera.position.set(val ? 0 : 0, val ? 30 : 20, val ? 40 : 30);
    controls.target.set(val ? 0 : 0, val ? 12 : 0, val ? 0 : 0);
  });

  // UI: Waterhole Rim Glow Toggle
  ui.addToggle('Rim Glow', false, (val) => {
    registry.waterhole.children[1].material.emissive = val ? new THREE.Color(0x8B4513) : new THREE.Color(0x000000);
    registry.waterhole.children[1].material.emissiveIntensity = val ? 0.8 : 0;
  });

  // UI: Foliage Bounce Toggle
  ui.addToggle('Foliage Bounce', false, (val) => {
    registry.foliage.children.forEach(pad => {
      pad.material.metalness = val ? 0.1 : 0.0;
      pad.material.roughness = val ? 0.8 : 0.5;
    });
  });

  // UI: Stone Glow Toggle
  ui.addToggle('Stone Glow', false, (val) => {
    registry.stones.children.forEach(stone => {
      stone.material.emissive = val ? new THREE.Color(0xF5F5F5) : new THREE.Color(0x000000);
      stone.material.emissiveIntensity = val ? 0.5 : 0;
    });
  });

  // UI: Tussock Glow Toggle
  ui.addToggle('Tussock Glow', false, (val) => {
    registry.tussocks.children.forEach(tussock => {
      tussock.material.emissive = val ? new THREE.Color(0x8B4513) : new THREE.Color(0x000000);
      tussock.material.emissiveIntensity = val ? 0.3 : 0;
    });
  });

  // UI: Water Reflection Toggle
  ui.addToggle('Water Reflection', false, (val) => {
    registry.waterhole.children[0].material.metalness = val ? 0.3 : 0.1;
    registry.waterhole.children[0].material.roughness = val ? 0.7 : 0.9;
  });

  return { update: () => {} };
}