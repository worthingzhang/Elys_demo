export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // UI callbacks
  ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, (val) => {
    const brineMeshes = registry.mainStructure.children.flatMap(c => c.children).filter(m => m.name === 'brine');
    brineMeshes.forEach(brine => {
      brine.position.y = -0.1 + (val - 0.5) * 0.4; // Flood depth
      brine.material.opacity = 0.9 + val * 0.1; // More transparent = deeper flood
    });
  });

  ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, (val) => {
    const hue = (val - 65) / 100 * 120 + 30; // 30-150° for rose to violet
    const skyColor = new THREE.Color().setHSL(hue / 360, 0.8, 0.8);
    scene.background = skyColor;
    registry.lights.hemi.color.setHSL(hue / 360, 0.8, 0.8);
    registry.lights.dir.color.setHSL(hue / 360, 0.8, 0.8);
    registry.mainStructure.children.forEach(hex => {
      hex.children[0].material.color.setHSL(hue / 360, 0.7, 0.95);
    });
  });

  ui.addToggle('Ridge Relief Boost', false, (val) => {
    registry.mainStructure.children.forEach(hex => {
      hex.children[0].scale.y = val ? 1.5 : 1.0;
    });
  });

  // Add fine details: glossy brine highlights
  const brineMeshes = registry.mainStructure.children.flatMap(c => c.children).filter(m => m.name === 'brine');
  brineMeshes.forEach(brine => {
    brine.material.metalness = 0.95;
    brine.material.roughness = 0.05;
    brine.material.transparent = true;
    brine.material.opacity = 0.9;
    brine.material.envMapIntensity = 2;
  });

  // Add emissive glow to salt heaps
  registry.heaps.children.forEach(cone => {
    cone.material.emissive = new THREE.Color(0x87CEEB);
    cone.material.emissiveIntensity = 0.3;
  });

  // Add camera polish
  camera.position.set(25, 15, 40);
  controls.target.set(0, 0, 0);

  // Add subtle ambient occlusion to brine
  registry.brine.children.forEach(brine => {
    brine.castShadow = true;
    brine.receiveShadow = true;
  });

  // Add procedural update loop
  return { update: (dt, elapsed) => {
    // Optional: animate brine shimmer
    registry.brine.children.forEach(brine => {
      brine.rotation.x += 0.001;
    });
  } };
}