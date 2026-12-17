export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground } = registry;
  const dish = mainStructure.children[2]; // porcelain dish
  const coilRing = mainStructure.children[1]; // upper copper ring

  // Ferrofluid pool (glossy black obsidian)
  const fluidPool = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.05 })
  );
  fluidPool.position.y = 0.6;
  fluidPool.position.x = 0;
  fluidPool.position.z = 0;
  fluidPool.rotation.x = -Math.PI / 2;
  mainStructure.add(fluidPool);

  // Magnetic spikes (conical radial array)
  const spikesGroup = new THREE.Group();
  spikesGroup.position.y = 0.6;
  spikesGroup.position.x = 0;
  spikesGroup.position.z = 0;
  spikesGroup.rotation.x = -Math.PI / 2;

  for (let i = 0; i < 32; i++) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.1, 8),
      new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.05 })
    );
    spike.position.x = Math.cos(i * Math.PI * 2 / 32) * 0.58;
    spike.position.z = Math.sin(i * Math.PI * 2 / 32) * 0.58;
    spike.rotation.x = -Math.PI / 2;
    spikesGroup.add(spike);
  }
  mainStructure.add(spikesGroup);

  // Register new components
  registry.fluidPool = fluidPool;
  registry.spikesGroup = spikesGroup;

  // Adjust camera for better rear angle framing
  camera.position.set(0, 1.8, 4.5);
  controls.target.set(0, 0.6, 0);

  // Add UI controls for Layer 2
  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, (val) => {
    const scale = val / 10; // 0-1 scale for spike height
    for (let i = 0; i < spikesGroup.children.length; i++) {
      spikesGroup.children[i].scale.set(scale, scale, scale);
    }
    registry.needle.rotation.z = (val / 10) * Math.PI * 2;
  });

  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, (val) => {
    for (let i = 0; i < mainStructure.children[4].children.length; i++) {
      mainStructure.children[4].children[i].material.color.setHSL(val / 360, 1, 0.5);
    }
  });

  ui.addToggle('Magnetic Pulse Mode', true, (val) => {
    // Placeholder for pulse animation logic
  });
}