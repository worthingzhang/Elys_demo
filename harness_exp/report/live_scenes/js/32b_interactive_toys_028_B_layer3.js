export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const spikeBase = registry.spikeBase;
  const gaugeNeedle = registry.gaugeNeedle;
  const rimLightRing = registry.rimLightRing;
  const ferrofluidPool = registry.ferrofluidPool;

  // Add concentric ferrofluid spikes (procedural geometry via Group + dynamic update)
  const spikeGeometry = new THREE.CylinderGeometry(0.01, 0.01, 0.05, 8);
  const spikeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0.95 });
  const spikes = new THREE.Group();
  spikeBase.add(spikes);
  registry.spikes = spikes;

  // Generate initial spikes (concentric rings, radial)
  const rings = 4;
  const spikesPerRing = 32;
  const baseRadius = 1.8;
  const maxHeight = 0.3;
  for (let r = 0; r < rings; r++) {
    const radius = baseRadius * (r + 1) / rings;
    const height = maxHeight * (r + 1) / rings;
    for (let i = 0; i < spikesPerRing; i++) {
      const spike = new THREE.Mesh(spikeGeometry, spikeMaterial);
      const angle = (i / spikesPerRing) * Math.PI * 2;
      spike.position.set(radius * Math.cos(angle), 0.95 + height, radius * Math.sin(angle));
      spike.rotation.x = Math.PI / 2;
      spikes.add(spike);
    }
  }

  // Add subtle rim light glow (emissive)
  rimLightRing.material = new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8, emissive: 0x00ffff, emissiveIntensity: 0.8 });

  // UI Controls
  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, (value) => {
    const scale = Math.min(value / 10, 1);
    spikes.children.forEach(spike => {
      spike.position.y = 0.95 + (spike.position.y - 0.95) * scale;
    });
    gaugeNeedle.rotation.z = (value / 10) * Math.PI / 2;
  });

  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, (hue) => {
    const h = hue / 360;
    rimLightRing.material.color.setHSL(h, 1, 0.7);
    rimLightRing.material.emissive.setHSL(h, 1, 0.7);
  });

  ui.addToggle('Magnetic Pulse Mode', true, (active) => {
    registry.pulseActive = active;
  });

  // Camera & Lighting Polish
  camera.position.set(2.2, 2.0, 2.8);
  controls.target.set(0, 0.5, 0);

  // Optional update loop for pulse mode
  return {
    update(dt, elapsed) {
      if (registry.pulseActive) {
        const t = elapsed * 0.1;
        spikes.children.forEach((spike, i) => {
          const angle = spike.position.x * 0.5 + t;
          const pulse = Math.sin(angle) * 0.05;
          spike.position.y = 0.95 + 0.2 + pulse;
        });
      }
    }
  };
}