export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine lighting: add emissive glow to sun for sunset effect
  const sunLight = registry.lights.sun;
  sunLight.color.set(0xffaa55);
  sunLight.intensity = 1.8;

  // Add subtle ambient glow for atmosphere
  const ambientLight = registry.lights.ambient;
  ambientLight.color.set(0x8a5a3c);

  // Add a soft rim light for baobab silhouette
  const rimLight = new THREE.DirectionalLight(0xffd700, 0.5);
  rimLight.position.set(-10, 15, 10);
  scene.add(rimLight);

  // Add subtle ground fog for depth
  scene.fog = new THREE.Fog(0x3d2c2c, 10, 100);

  // Refine camera for heroic framing
  camera.position.set(18, 12, 18);
  controls.target.set(0, 5, 0);
  controls.update();

  // Add subtle texture to baobab trunk with displacement
  const trunkMaterial = registry.baobabTrunk.material;
  trunkMaterial.roughness = 0.6;
  trunkMaterial.metalness = 0.15;
  trunkMaterial.color.set(0xe0e0e0);

  // Add subtle displacement to crown foliage for realism
  const foliageMaterials = [];
  registry.baobabCrown.children.forEach(bough => {
    if (bough.children[0]) {
      foliageMaterials.push(bough.children[0].material);
    }
  });

  // UI: Sun Height Slider
  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, (value) => {
    sunLight.position.y = value;
    sunLight.position.z = 10 + (value - 20) * 0.5;
    sunLight.position.x = 10;
    controls.update();
  });

  // UI: Wet / Dry Season Toggle
  ui.addToggle('Wet / Dry Season', false, (isWet) => {
    const groundMat = registry.ground.material;
    const grassMat = registry.grassGroup.children[0].material;
    const foliageMat = foliageMaterials[0];
    const waterholeMat = registry.waterhole.material;
    const rimMat = registry.waterholeRim.material;

    if (isWet) {
      groundMat.color.set(0x7c5a3c); // lush green-brown
      grassMat.color.set(0x6b8e23); // green grass
      foliageMat.color.set(0x32cd32); // vibrant green
      waterholeMat.color.set(0x003366); // deeper water
      rimMat.color.set(0x654360); // wet clay
    } else {
      groundMat.color.set(0xc86b4c); // dry ochre
      grassMat.color.set(0xd4af37); // golden dry grass
      foliageMat.color.set(0x6b8e23); // olive
      waterholeMat.color.set(0x3a3a3a); // dry clay
      rimMat.color.set(0xa0522d); // dry clay
    }

    // Scale waterhole for wet season
    registry.waterhole.scale.set(isWet ? 1.1 : 0.98);
    registry.waterhole.position.y = isWet ? 0.2 : 0.05;
  });

  // UI: Canopy Foliage Fullness Slider
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (value) => {
    registry.baobabCrown.children.forEach(bough => {
      if (bough.children[0]) {
        bough.children[0].scale.set(value, value, value);
      }
    });
  });

  // Optional: smooth update for animation
  return {
    update(dt, elapsed) {
      // Optional: subtle ambient light pulse
      const time = elapsed * 0.001;
      registry.lights.ambient.intensity = 0.8 + 0.2 * Math.sin(time * 0.5);
    }
  };
}