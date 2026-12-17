export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Polish materials: add emissive glow to agate liners and crystals
  const agateMaterial = registry.leftCavity.children[0].material;
  agateMaterial.emissive = new THREE.Color(0x3a3a6a);
  agateMaterial.emissiveIntensity = 0.3;

  const amethystMaterial = registry.leftCavity.children[1].material;
  amethystMaterial.emissive = new THREE.Color(0x4a0d8a);
  amethystMaterial.emissiveIntensity = 0.1;

  const quartzMaterial = registry.leftCavity.children[2].material;
  quartzMaterial.emissive = new THREE.Color(0x000000);
  quartzMaterial.emissiveIntensity = 0.05;

  // Add UV inspection light (cyan fluorescence)
  const uvLight = new THREE.DirectionalLight(0x00ffff, 0.0);
  uvLight.position.set(0, 10, 5);
  scene.add(uvLight);
  registry.uvLight = uvLight;

  // Add accent lighting for moody gallery effect
  const accentLight = new THREE.SpotLight(0x6a0dad, 0.8, 15, Math.PI / 4, 1, 1);
  accentLight.position.set(0, 5, 0);
  accentLight.target.position.set(0, 0, 0);
  scene.add(accentLight);
  registry.accentLight = accentLight;

  // Refine camera for hero 3/4 framing
  camera.position.set(5, 3.5, 7);
  controls.target.set(0, 0.5, 0);

  // UI: Geode Clamshell Angle slider
  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (angle) => {
    const rad = (angle * Math.PI) / 180;
    registry.leftGeode.rotation.y = -rad;
    registry.rightGeode.rotation.y = rad;
    registry.leftCavity.rotation.y = -rad;
    registry.rightCavity.rotation.y = rad;
  });

  // UI: Crystal Luminescence slider
  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, (lum) => {
    amethystMaterial.emissiveIntensity = lum * 0.2;
    quartzMaterial.emissiveIntensity = lum * 0.05;
    agateMaterial.emissiveIntensity = lum * 0.15;
  });

  // UI: Mineral UV Inspection toggle
  ui.addToggle('Mineral UV Inspection', false, (on) => {
    registry.uvLight.intensity = on ? 0.8 : 0.0;
    registry.accentLight.intensity = on ? 0.0 : 0.8;
  });

  // Optional: smooth update for dynamic lighting
  return {
    update(dt, elapsed) {
      // Optional: subtle pulsing glow for crystals
      const time = elapsed * 0.005;
      registry.accentLight.intensity = 0.8 + Math.sin(time) * 0.2;
    }
  };
}