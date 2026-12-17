export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine camera for tighter 3/4 hero view
  camera.position.set(6, 3, 5);
  controls.target.set(0, 0.5, 0);

  // Add emissive glow to grid rings (for 'Grid Thermal Glow' toggle)
  const gridMat = registry.gridGroup.children[0].material;
  gridMat.emissive = new THREE.Color(0x0088ff);
  gridMat.emissiveIntensity = 0.3;
  gridMat.transparent = true;
  gridMat.opacity = 0.8;

  // Add subtle glow to plume for better visibility
  const plumeMat = registry.plume.material;
  plumeMat.emissive = new THREE.Color(0x00aaff);
  plumeMat.emissiveIntensity = 0.5;

  // Add overhead lights (for toggle)
  const overheadLight = new THREE.DirectionalLight(0xffffff, 0.8);
  overheadLight.position.set(0, 10, 0);
  overheadLight.castShadow = true;
  overheadLight.shadow.mapSize.set(1024, 1024);
  overheadLight.shadow.camera.near = 0.1;
  overheadLight.shadow.camera.far = 20;
  scene.add(overheadLight);
  registry.overheadLight = overheadLight;
  overheadLight.visible = false;

  // Add accent details: thruster grid perforations (using geometry)
  const gridRings = registry.gridGroup.children;
  gridRings.forEach(ring => {
    const geo = ring.geometry;
    const positions = geo.attributes.position.array;
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], y = positions[i + 1], z = positions[i + 2];
      if (Math.sqrt(x * x + z * z) > 0.9) continue; // only inner ring
      if (Math.random() < 0.1) { // sparse perforations
        positions[i + 1] = -0.1; // indent
      }
    }
    geo.attributes.position.needsUpdate = true;
  });

  // Add small thruster nozzle cap (black, at rear)
  const nozzleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.8, metalness: 0.2 })
  );
  nozzleCap.position.set(0, 0.5, 0.8);
  registry.gridGroup.add(nozzleCap);

  // Add small thruster manifold cap (at front)
  const manifoldCap = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.2, 0.1, 16),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.8 })
  );
  manifoldCap.position.set(0, 0.5, -1.5);
  registry.thrusterHousing.add(manifoldCap);

  // Add UI controls
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (value) => {
    const plume = registry.plume;
    const length = 4 + value * 0.02; // 0-100 => 4-6
    plume.scale.z = length;
    plume.material.opacity = 0.6 + value * 0.002;
    plume.material.emissiveIntensity = 0.5 + value * 0.005;
    plume.position.z = 2.5 + (length - 4) * 0.5; // move back as plume grows
  });

  ui.addToggle('Test Cell Overhead Lights', false, (on) => {
    registry.overheadLight.visible = on;
    if (on) {
      registry.overheadLight.intensity = 0.8;
    } else {
      registry.overheadLight.intensity = 0;
    }
  });

  ui.addToggle('Grid Thermal Glow', true, (on) => {
    const gridMat = registry.gridGroup.children[0].material;
    gridMat.emissiveIntensity = on ? 0.3 : 0;
    gridMat.emissive = on ? new THREE.Color(0x0088ff) : new THREE.Color(0x000000);
  });

  // Optional: smooth plume animation (if needed)
  return {
    update(dt, elapsed) {
      // Optional: subtle plume pulse
      const plume = registry.plume;
      const time = elapsed * 0.01;
      plume.scale.z = 4 + Math.sin(time) * 0.2;
      plume.material.opacity = 0.6 + Math.sin(time) * 0.1;
    }
  };
}