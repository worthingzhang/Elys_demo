export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const sailShells = registry.sailShells;
  const curtainWalls = registry.curtainWalls;
  const bollards = registry.bollards;
  const ground = registry.ground;
  const promenade = registry.promenade;

  // Add ribbed texture to sail shells (using geometry modification)
  sailShells.children.forEach((shell, i) => {
    const geo = shell.geometry;
    const positions = geo.attributes.position.array;
    for (let j = 0; j < positions.length; j += 3) {
      const x = positions[j];
      const z = positions[j + 2];
      const r = Math.sqrt(x * x + z * z);
      positions[j + 1] += Math.sin(r * 4 + i * 0.5) * 0.05; // Add subtle radial ribs
    }
    geo.attributes.position.needsUpdate = true;
  });

  // Add emissive glow to curtain walls (for "Foyer Gala Glow" toggle)
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0x8b7355,
    roughness: 0.6,
    metalness: 0.3,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  curtainWalls.children.forEach(wall => wall.material = curtainMat);

  // Add transparency to curtain walls (for "Glass Transparency" slider)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8b7355,
    roughness: 0.6,
    metalness: 0.3,
    transparent: true,
    opacity: 0.35,
    transmission: 0.35,
    clearcoat: 0.8
  });
  curtainWalls.children.forEach(wall => wall.material = glassMat);

  // Add warm interior glow to bollards and curtain walls
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.4,
    metalness: 0.6,
    emissive: 0x000000,
    emissiveIntensity: 0
  });
  bollards.children.forEach(b => b.material = bollardMat);

  // Add directional light for sunset azimuth control
  const sunLight = new THREE.DirectionalLight(0xffd700, 0.8);
  sunLight.position.set(10, 10, 5);
  scene.add(sunLight);
  registry.sunLight = sunLight;

  // UI Controls
  ui.addToggle('Foyer Gala Glow', true, (on) => {
    curtainWalls.children.forEach(wall => {
      wall.material.emissiveIntensity = on ? 0.8 : 0;
      wall.material.emissive.setHex(on ? 0xffa500 : 0x000000);
    });
    bollards.children.forEach(b => {
      b.material.emissiveIntensity = on ? 0.5 : 0;
      b.material.emissive.setHex(on ? 0xffd700 : 0x000000);
    });
  });

  ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, (azimuth) => {
    const rad = THREE.MathUtils.degToRad(azimuth);
    sunLight.position.set(Math.cos(rad) * 10, 5, Math.sin(rad) * 10);
    sunLight.lookAt(0, 0, 0);
  });

  ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, (opacity) => {
    curtainWalls.children.forEach(wall => {
      wall.material.opacity = opacity;
      wall.material.transmission = opacity;
    });
  });

  // Refine camera for heroic 3/4 view
  camera.position.set(18, 14, 18);
  controls.target.set(0, 2.5, 0);

  // Optional update loop for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: subtle pulsing glow for bollards if needed
      const time = elapsed * 0.01;
      bollards.children.forEach(b => {
        b.material.emissiveIntensity = 0.5 + 0.2 * Math.sin(time * 0.5);
      });
    }
  };
}