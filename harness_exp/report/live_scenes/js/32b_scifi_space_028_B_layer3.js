export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add emissive glow to thruster grid rings (thermal glow toggle)
  const gridRings = registry.gridGroup.children;
  const gridGlowMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8, emissive: 0x000000, emissiveIntensity: 0 });
  gridRings.forEach(ring => {
    ring.material = gridGlowMat;
  });

  // Add overhead floodlights (toggleable)
  const overheadLight = new THREE.SpotLight(0xffffff, 0, 15, Math.PI / 4, 0.5);
  overheadLight.position.set(0, 10, 0);
  overheadLight.castShadow = true;
  overheadLight.shadow.mapSize.set(1024, 1024);
  scene.add(overheadLight);
  registry.overheadLight = overheadLight;

  // Add plasma plume glow (dynamic throttle)
  const plumeMesh = registry.plumeGroup.children[0];
  const plumeMat = plumeMesh.material;
  plumeMat.emissive = new THREE.Color(0x00aaff);
  plumeMat.emissiveIntensity = 0.5;

  // UI controls
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (value) => {
    const scale = value / 100;
    plumeMesh.scale.z = 0.8 + scale * 2.2;
    plumeMat.emissiveIntensity = 0.5 + scale * 1.5;
    plumeMat.opacity = 0.4 + scale * 0.6;
    gridRings.forEach(ring => {
      ring.material.emissiveIntensity = 0.1 + scale * 0.9;
    });
  });

  ui.addToggle('Test Cell Overhead Lights', false, (on) => {
    overheadLight.intensity = on ? 1 : 0;
    overheadLight.visible = on;
  });

  ui.addToggle('Grid Thermal Glow', true, (on) => {
    gridRings.forEach(ring => {
      ring.material.emissiveIntensity = on ? 0.8 : 0;
    });
  });

  // Refine camera for hero view
  camera.position.set(8, 4, 6);
  controls.target.set(0, 0.5, 0);

  // Optional update loop for smooth animation
  return {
    update(dt, elapsed) {
      // Optional: subtle plume pulse (if desired)
      const plume = registry.plumeGroup.children[0];
      plume.scale.z = 0.8 + Math.sin(elapsed * 0.5) * 0.2;
    }
  };
}