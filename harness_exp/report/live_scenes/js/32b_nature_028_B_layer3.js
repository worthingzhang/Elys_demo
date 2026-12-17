export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add fine details: weathering cracks on geode shells
  const crackMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9, metalness: 0.05 });
  const crackGeom = new THREE.PlaneGeometry(0.1, 0.1, 1, 1);
  const crack = new THREE.Mesh(crackGeom, crackMat);
  crack.rotation.x = Math.PI / 2;
  crack.position.set(-2.5, 0.1, 0);
  crack.rotation.y = -0.3;
  registry.leftGeode.add(crack);
  const crack2 = crack.clone();
  crack2.position.set(2.5, 0.1, 0);
  crack2.rotation.y = 0.3;
  registry.rightGeode.add(crack2);

  // Add subtle glow to cavity rims (agate bands)
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x800080, roughness: 0.3, metalness: 0.0, emissive: 0x000000, emissiveIntensity: 0.1 });
  registry.leftGeode.children[1].material = glowMat;
  registry.rightGeode.children[1].material = glowMat;

  // Add UV inspection light (cyan fluorescence)
  const uvLight = new THREE.DirectionalLight(0x00ffff, 0.0);
  uvLight.position.set(0, 10, 5);
  scene.add(uvLight);
  registry.uvLight = uvLight;

  // Add hidden calcite veins (fluorescent under UV)
  const calciteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.0, emissive: 0x00ffff, emissiveIntensity: 0.0 });
  const calciteGeom = new THREE.PlaneGeometry(0.3, 0.3, 1, 1);
  const calcite = new THREE.Mesh(calciteGeom, calciteMat);
  calcite.rotation.x = Math.PI / 2;
  calcite.position.set(-2.5, 0.2, 0);
  calcite.rotation.y = -0.3;
  registry.leftGeode.add(calcite);
  const calcite2 = calcite.clone();
  calcite2.position.set(2.5, 0.2, 0);
  calcite2.rotation.y = 0.3;
  registry.rightGeode.add(calcite2);

  // UI: Geode Clamshell Angle
  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (angle) => {
    const rad = (angle * Math.PI) / 180;
    registry.leftGeode.rotation.y = -rad;
    registry.rightGeode.rotation.y = rad;
  });

  // UI: Crystal Luminescence
  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, (lum) => {
    registry.crystalGroup.children.forEach(crystal => {
      if (crystal.material.color.getHex() === 0x6a0dad) {
        crystal.material.emissive.setHex(0x6a0dad);
        crystal.material.emissiveIntensity = lum * 0.5;
      }
    });
    registry.leftGeode.children[1].material.emissiveIntensity = lum * 0.3;
    registry.rightGeode.children[1].material.emissiveIntensity = lum * 0.3;
  });

  // UI: Mineral UV Inspection
  ui.addToggle('Mineral UV Inspection', false, (on) => {
    registry.uvLight.intensity = on ? 1.5 : 0.0;
    registry.leftGeode.children[2].material.emissiveIntensity = on ? 0.8 : 0.0;
    registry.rightGeode.children[2].material.emissiveIntensity = on ? 0.8 : 0.0;
  });

  // Refine camera framing
  camera.position.set(6, 4, 8);
  controls.target.set(0, 0.5, 0);

  // Optional update for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: subtle pulsing glow for crystals
      const time = elapsed * 0.001;
      registry.crystalGroup.children.forEach(crystal => {
        if (crystal.material.color.getHex() === 0x6a0dad) {
          crystal.material.emissiveIntensity = 0.3 + Math.sin(time * 0.5) * 0.1;
        }
      });
    }
  };
}