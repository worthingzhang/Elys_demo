export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure } = registry;
  const dish = mainStructure.children[2];
  const gaugeFace = mainStructure.children[3];
  const rimLEDs = mainStructure.children[5];

  // Ferrofluid pool (glossy black obsidian)
  const ferrofluid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.04, 32),
    new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.1 })
  );
  ferrofluid.position.y = 0.6;
  ferrofluid.rotation.x = -Math.PI / 2;
  dish.add(ferrofluid);
  registry.ferrofluid = ferrofluid;

  // Magnetic spikes (conical radial array)
  const spikes = new THREE.Group();
  spikes.position.y = 0.6;
  for (let i = 0; i < 32; i++) {
    const spike = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.1 })
    );
    spike.rotateX(Math.PI / 2);
    spike.rotateZ(i * Math.PI * 2 / 32);
    spike.position.set(
      Math.cos(i * Math.PI * 2 / 32) * 0.04,
      0,
      Math.sin(i * Math.PI * 2 / 32) * 0.04
    );
    spikes.add(spike);
  }
  dish.add(spikes);
  registry.spikes = spikes;

  // Add UI controls
  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, (val) => {
    const scale = val / 10;
    spikes.scale.set(scale, scale, scale);
    gaugeFace.children[0].rotation.z = (val / 10) * Math.PI;
  });
  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, (val) => {
    const hue = val / 360;
    rimLEDs.children.forEach((led, i) => {
      led.material.color.setHSL(hue, 1, 0.5);
    });
  });
  ui.addToggle('Magnetic Pulse Mode', true, (val) => {
    if (val) {
      const pulse = () => {
        spikes.rotation.y += 0.01;
        requestAnimationFrame(pulse);
      };
      pulse();
    }
  });

  // Finalize camera
  controls.target.set(0, 0.6, 0);
  camera.position.set(0, 1.8, 3.5);
}