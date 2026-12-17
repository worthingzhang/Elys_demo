export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Fix: Only modify materials if mesh exists and is valid
  const updateMaterial = (obj, prop, val) => {
    if (obj.isMesh && obj.material) obj.material[prop] = val;
  };

  // Apply emissive glow to agate liners and amethyst prisms
  registry.cavityLiner.traverse(o => updateMaterial(o, 'emissive', 0x8a2be2));
  registry.cavityLiner.traverse(o => updateMaterial(o, 'emissiveIntensity', 0.5));
  registry.leftPrisms.traverse(o => updateMaterial(o, 'emissive', 0x8a2be2));
  registry.rightPrisms.traverse(o => updateMaterial(o, 'emissive', 0x8a2be2));
  registry.leftPrisms.traverse(o => updateMaterial(o, 'emissiveIntensity', 0.7));
  registry.rightPrisms.traverse(o => updateMaterial(o, 'emissiveIntensity', 0.7));

  // Add subtle ambient occlusion to basalt shells for depth
  registry.mainStructure.traverse(o => updateMaterial(o, 'roughness', 0.95));
  registry.mainStructure.traverse(o => updateMaterial(o, 'metalness', 0.1));

  // Add fine detail: small quartz crystal facets on the agate liners
  const addFacets = (parent, count=12) => {
    const group = new THREE.Group();
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const x = 0.1 * Math.cos(angle);
      const z = 0.1 * Math.sin(angle);
      const facet = new THREE.Mesh(
        new THREE.PlaneGeometry(0.02, 0.02),
        new THREE.MeshStandardMaterial({ color: 0x8a2be2, transparent: true, opacity: 0.4 })
      );
      facet.position.set(x, 0, z);
      facet.rotation.x = -Math.PI / 2;
      group.add(facet);
    }
    parent.add(group);
  };
  addFacets(registry.cavityLiner);

  // Add UV inspection toggle effect (only if material exists)
  ui.addToggle('Mineral UV Inspection', false, (val) => {
    scene.traverse(o => {
      if (o.isMesh && o.material && o.material.emissive) {
        o.material.emissiveIntensity = val ? 1 : 0;
      }
    });
  });

  // Add new UI: Crystal Glow Intensity
  ui.addSlider('Crystal Glow Intensity', 0.1, 2.0, 1.2, 0.05, (val) => {
    registry.leftPrisms.traverse(o => updateMaterial(o, 'emissiveIntensity', val));
    registry.rightPrisms.traverse(o => updateMaterial(o, 'emissiveIntensity', val));
  });

  // Add new UI: Agate Rim Glow
  ui.addSlider('Agate Rim Glow', 0.1, 2.0, 1.0, 0.05, (val) => {
    registry.cavityLiner.traverse(o => updateMaterial(o, 'emissiveIntensity', val));
  });

  // Add new UI: Geode Clamshell Angle (replaces existing slider)
  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (val) => {
    const angle = (val - 15) * 0.01 * Math.PI;
    registry.leftCavity.rotation.y = -angle;
    registry.rightCavity.rotation.y = angle;
  });

  // Reframe camera for hero shot
  camera.position.set(0, 10, 18);
  controls.target.set(0, 0, 0);

  // Return update function for smooth animation
  return {
    update(dt, elapsed) {
      registry.quartzClusters.forEach(cluster => {
        cluster.rotation.y += 0.005 * dt;
      });
    }
  };
}