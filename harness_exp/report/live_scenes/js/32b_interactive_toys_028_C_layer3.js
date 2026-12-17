export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const ferrofluid = registry.ferrofluid;
  const rimLight = registry.rimLight;
  const needle = registry.needle;
  const gaugeFace = registry.gaugeFace;

  // Add Rosensweig spikes (concentric radial arrays) using procedural geometry
  const spikeGeometry = new THREE.BufferGeometry();
  const spikes = [];
  const spikeCount = 12;
  const spikeHeight = 0.15;
  const spikeRadius = 0.03;
  const positions = [];
  const normals = [];
  const uvs = [];

  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / spikeCount) * Math.PI * 2;
    const x = Math.cos(angle) * 1.7;
    const z = Math.sin(angle) * 1.7;
    const y = 0.95 + spikeHeight;
    positions.push(x, y, z);
    positions.push(x, 0.95, z); // base
    positions.push(x, y, z);
    positions.push(x + Math.cos(angle + Math.PI/2) * 0.05, y, z + Math.sin(angle + Math.PI/2) * 0.05);
    positions.push(x, y, z);
    positions.push(x + Math.cos(angle - Math.PI/2) * 0.05, y, z + Math.sin(angle - Math.PI/2) * 0.05);

    // normals
    normals.push(0, 1, 0);
    normals.push(0, 1, 0);
    normals.push(0, 1, 0);
    normals.push(0, 1, 0);
    normals.push(0, 1, 0);
    normals.push(0, 1, 0);

    // uvs
    uvs.push(0.5, 0.5);
    uvs.push(0.5, 0.5);
    uvs.push(0.5, 0.5);
    uvs.push(0.5, 0.5);
    uvs.push(0.5, 0.5);
    uvs.push(0.5, 0.5);
  }

  spikeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  spikeGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  spikeGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  const spikeMaterial = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, metalness: 0.95 });
  const spikesMesh = new THREE.Mesh(spikeGeometry, spikeMaterial);
  spikesMesh.position.y = 0.95;
  mainStructure.add(spikesMesh);
  registry.spikes = spikesMesh;

  // Add subtle magnetic pulse ripple effect (optional animation)
  let pulsePhase = 0;
  let pulseSpeed = 0.02;

  // UI Controls
  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, (value) => {
    const heightScale = Math.pow(value / 10.0, 2.0); // smooth growth
    spikesMesh.scale.y = 1.0 + heightScale * 0.5;
    needle.rotation.z = -Math.PI / 2 + (value / 10.0) * Math.PI / 2;
  });

  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, (hue) => {
    const h = hue / 360;
    rimLight.material.color.setHSL(h, 1.0, 0.8);
  });

  ui.addToggle('Magnetic Pulse Mode', true, (enabled) => {
    pulseSpeed = enabled ? 0.02 : 0.001;
  });

  // Refine camera for hero 3/4 view
  camera.position.set(2.0, 1.6, 2.5);
  controls.target.set(0, 0.5, 0);

  // Optional: Add subtle ambient occlusion or rim lighting for depth
  const rimLight2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.8, 0.02, 32, 64),
    new THREE.MeshStandardMaterial({ color: 0x00ffff, roughness: 0.1, metalness: 0.8, transparent: true, opacity: 0.5 })
  );
  rimLight2.position.y = 0.95;
  rimLight2.rotation.x = Math.PI / 2;
  mainStructure.add(rimLight2);
  registry.rimLight2 = rimLight2;

  // Return update function for animation
  return {
    update(dt, elapsed) {
      if (registry.spikes) {
        const pulse = Math.sin(pulsePhase) * 0.1;
        registry.spikes.position.y = 0.95 + pulse;
        pulsePhase += pulseSpeed;
      }
    }
  };
}