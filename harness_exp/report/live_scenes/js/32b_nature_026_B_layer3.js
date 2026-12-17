export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine brine mirror material with sky reflection
  const brineMaterial = new THREE.MeshStandardMaterial({ color: 0x87ceeb, roughness: 0.05, metalness: 0.9, transparent: true, opacity: 1.0 });
  registry.brineGroup.children.forEach(brine => {
    brine.material = brineMaterial;
  });

  // Add subtle emissive glow to salt ridges for twilight effect
  const hexMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1, emissive: 0x000000, emissiveIntensity: 0.0 });
  registry.hexGroup.children.forEach(hex => {
    hex.material = hexMaterial;
  });

  // UI: Brine Flood Depth slider
  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (depth) => {
    registry.brineGroup.children.forEach(brine => {
      brine.position.y = -depth * 0.1; // Lower brine as depth increases
      brine.material.opacity = depth; // Fade out when dry
    });
  });

  // UI: Horizon Dawn Tint slider (0-100: white noon → rose-violet twilight)
  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (tint) => {
    const skyColor = new THREE.Color().lerpColors(0xffffff, 0x8b008b, tint / 100);
    scene.background = skyColor;
    const brineColor = new THREE.Color().lerpColors(0x87ceeb, 0x8b008b, tint / 100);
    registry.brineGroup.children.forEach(brine => {
      brine.material.color = brineColor;
    });
    registry.lights.directional.color = new THREE.Color().lerpColors(0xffffff, 0xff69b4, tint / 100);
  });

  // UI: Ridge Relief Boost toggle
  ui.addToggle('Ridge Relief Boost', false, (boost) => {
    const height = boost ? 0.2 : 0.1;
    registry.hexGroup.children.forEach(hex => {
      hex.position.y = height / 2;
      hex.scale.y = height / 0.1;
    });
  });

  // Add subtle ambient glow to salt mounds
  const coneMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05, emissive: 0x000000, emissiveIntensity: 0.0 });
  registry.coneGroup.children.forEach(cone => {
    cone.material = coneMaterial;
  });

  // Refine camera for hero framing
  camera.position.set(7, 4, 10);
  controls.target.set(0, 0.5, 0);

  // Optional: smooth update for dynamic lighting
  return {
    update(dt, elapsed) {
      // Optional: subtle pulsing glow on salt ridges
      const time = elapsed * 0.001;
      registry.hexGroup.children.forEach(hex => {
        hex.material.emissiveIntensity = 0.05 + 0.05 * Math.sin(time * 0.5);
      });
    }
  };
}