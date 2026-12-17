export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine baobab trunk height for better proportion
  registry.baobabTrunk.position.y = 4.5;
  registry.baobabCrownBase.position.y = 9.5;

  // Add subtle emissive glow to baobab trunk for sunset silhouette
  if (registry.baobabTrunk.material) {
    registry.baobabTrunk.material.emissive = new THREE.Color(0xffd700);
    registry.baobabTrunk.material.emissiveIntensity = 0.1;
  }

  // Add ambient occlusion to kopje rocks for realism
  registry.kopje.traverse(obj => {
    if (obj.isMesh && obj.material) {
      obj.material.roughness = 0.95;
    }
  });

  // Add subtle rim lighting to foliage pads
  registry.baobabFoliage.traverse(obj => {
    if (obj.isMesh && obj.material) {
      obj.material.emissive = new THREE.Color(0x8f9779);
      obj.material.emissiveIntensity = 0.05;
    }
  });

  // Add fine cracks to waterhole rim for weathered clay
  const crackGeometry = new THREE.PlaneGeometry(0.5, 0.5, 4, 4);
  const crackMaterial = new THREE.MeshStandardMaterial({ color: 0x663300, roughness: 0.7, metalness: 0.1 });
  const cracks = new THREE.Group();
  registry.waterholeRim.add(cracks);

  for (let i = 0; i < 10; i++) {
    const crack = new THREE.Mesh(crackGeometry, crackMaterial);
    crack.position.set(
      -5 + Math.random() * 5.5,
      -0.1,
      Math.random() * 4 - 2
    );
    crack.rotation.x = Math.random() * Math.PI;
    crack.rotation.z = Math.random() * Math.PI;
    crack.scale.set(0.1, 0.1, 0.1);
    cracks.add(crack);
  }

  // Add subtle wind animation to grass tussocks
  registry.tussocks.traverse(obj => {
    if (obj.isMesh) obj.userData.windOffset = Math.random() * 0.5;
  });

  // UI Controls
  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, (val) => {
    registry.lights.sun.position.y = val;
    registry.lights.sun.position.x = 10 + (val - 20) * 0.5;
    controls.target.set(0, 5, 0);
    controls.update();
  });

  ui.addToggle('Wet / Dry Season', false, (isWet) => {
    const groundColor = isWet ? 0x5c8c4a : 0xc86b4c;
    const foliageColor = isWet ? 0x3a7a3a : 0x6b8e23;
    const waterColor = isWet ? 0x003366 : 0x3a3a3a;
    const waterOpacity = isWet ? 0.9 : 0.8;
    const grassColor = isWet ? 0x8c9c4a : 0x8c7c4a;

    registry.ground.material.color.set(groundColor);
    registry.baobabFoliage.traverse(obj => {
      if (obj.isMesh && obj.material) obj.material.color.set(foliageColor);
    });
    registry.waterSurface.material.color.set(waterColor);
    registry.waterSurface.material.opacity = waterOpacity;
    registry.tussocks.traverse(obj => {
      if (obj.isMesh && obj.material) obj.material.color.set(grassColor);
    });
  });

  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (val) => {
    registry.baobabFoliage.traverse(obj => {
      if (obj.isMesh) obj.scale.set(val, val, val);
    });
  });

  // Final camera framing
  camera.position.set(12, 10, 12);
  controls.target.set(0, 5, 0);
  controls.update();

  // Optional animation
  return {
    update(dt, elapsed) {
      registry.tussocks.traverse(obj => {
        if (obj.isMesh && obj.userData.windOffset) {
          const offset = Math.sin(elapsed * 0.05 + obj.userData.windOffset) * 0.1;
          obj.rotation.z = offset;
        }
      });
    }
  };
}