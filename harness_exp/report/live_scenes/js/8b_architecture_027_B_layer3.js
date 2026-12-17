export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Add sail ribbing detail (stripes on ceramic shells)
  registry.sails.traverse(child => {
    if (child.isMesh && child.geometry instanceof THREE.CylinderGeometry) {
      const mat = child.material;
      const geo = child.geometry;
      const ribCount = 16;
      const ribWidth = 0.2;
      const ribMat = new THREE.MeshBasicMaterial({ color: 0xCCCCCC, transparent: true, opacity: 0.3 });
      for (let i = 0; i <= ribCount; i++) {
        const rib = new THREE.Mesh(
          new THREE.PlaneGeometry(geo.parameters.radiusTop * 2, ribWidth),
          ribMat
        );
        rib.rotation.x = -Math.PI / 2;
        rib.position.y = geo.parameters.height / 2;
        rib.position.x = (i / ribCount) * geo.parameters.radiusTop * 2 - geo.parameters.radiusTop;
        child.add(rib);
      }
    }
  });

  // Add interior foyer glow under curtains (amber emissive)
  registry.curtains.traverse(child => {
    if (child.isMesh) {
      child.material.emissive.set(0xFFA500);
      child.material.emissiveIntensity = 0.8;
    }
  });

  // Add harbor water reflections
  registry.water.traverse(child => {
    if (child.isMesh) {
      child.material.transparent = true;
      child.material.opacity = 0.8;
      child.material.reflectivity = 0.8;
    }
  });

  // Add camera framing for grand reveal
  camera.position.set(35, 40, 70);
  controls.target.set(0, 0, 0);

  // Add UI: Toggle "Sail Glow" (emissive on shells)
  ui.addToggle('Sail Glow', false, () => {
    registry.sails.traverse(child => {
      if (child.isMesh) child.material.emissive.set(0xCCCCCC);
      child.material.emissiveIntensity = child.material.emissiveIntensity > 0 ? 0 : 1.2;
    });
  });

  // Add UI: Slider "Shell Opacity" (adjust sail ceramic transparency)
  ui.addSlider('Shell Opacity', 0.1, 1.0, 0.8, 0.05, (val) => {
    registry.sails.traverse(child => {
      if (child.isMesh) child.material.opacity = val;
    });
  });

  // Add UI: Button "Reset Camera" (reset to Layer 2 framing)
  ui.addButton('Reset Camera', () => {
    camera.position.set(30, 30, 60);
    controls.target.set(0, 0, 0);
  });

  // Add UI: Slider "Water Reflection Intensity"
  ui.addSlider('Water Reflection', 0.0, 1.0, 0.8, 0.05, (val) => {
    registry.water.traverse(child => {
      if (child.isMesh) child.material.reflectivity = val;
    });
  });

  // Add UI: Toggle "Bollard Glow" (brass lights)
  ui.addToggle('Bollard Glow', true, () => {
    registry.bollards.traverse(child => {
      if (child.isMesh) {
        child.material.emissive.set(0xFFD700);
        child.material.emissiveIntensity = child.material.emissiveIntensity > 0 ? 0 : 1.5;
      }
    });
  });

  // Add subtle sail rotation animation (optional)
  const sailRot = () => {
    registry.sails.rotation.y += 0.005;
  };

  return { update: (dt, elapsed) => {
    if (elapsed > 0) sailRot();
  } };
}