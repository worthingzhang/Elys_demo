export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine lighting for sunset ambiance
  const dirLight = registry.lights.dirLight;
  dirLight.color.set(0xFFA500); // Amber sun
  dirLight.intensity = 1.5;

  // Add emissive crown foliage (olive pads)
  const crown = registry.crown;
  const foliage = new THREE.Group();
  crown.add(foliage);
  for (let i = 0; i < 7; i++) {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.5, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x4B5320, emissive: 0x202020, emissiveIntensity: 1.5, metalness: 0.1, roughness: 0.8 })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(
      Math.cos(i * Math.PI * 2 / 7) * 4,
      0,
      Math.sin(i * Math.PI * 2 / 7) * 4
    );
    foliage.add(pad);
  }

  // Waterhole rim material switch (Wet/Dry Season)
  ui.addToggle('Wet / Dry Season', false, (val) => {
    const rim = registry.ground.children[1];
    rim.material.color.set(val ? 0x008000 : 0x8B4513);
    rim.material.metalness = val ? 0.3 : 0.2;
    rim.material.roughness = val ? 0.7 : 0.9;
  });

  // Crown foliage fullness (scale leaf pads)
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (val) => {
    const pads = foliage.children;
    for (let i = 0; i < pads.length; i++) {
      pads[i].scale.set(val, val, val);
    }
  });

  // Camera framing: pull back for hero view
  camera.position.set(0, 20, 35);
  controls.target.set(0, 0, 0);

  // Add subtle ambient occlusion for depth
  scene.environmentMap = new THREE.CubeTextureLoader().load([
    'https://threejs.org/examples/textures/bricks/px.jpg',
    'https://threejs.org/examples/textures/bricks/nx.jpg',
    'https://threejs.org/examples/textures/bricks/py.jpg',
    'https://threejs.org/examples/textures/bricks/ny.jpg',
    'https://threejs.org/examples/textures/bricks/pz.jpg',
    'https://threejs.org/examples/textures/bricks/nz.jpg'
  ]);
  scene.environmentMap.encoding = THREE.sRGBEncoding;

  // Add emissive glow to trunk base for grounding
  const trunk = registry.trunk;
  const trunkMat = trunk.children[0].material;
  trunkMat.emissive = new THREE.Color(0x800000);
  trunkMat.emissiveIntensity = 0.3;

  // Add subtle ground texture variation
  const earthPad = registry.ground.children[0];
  earthPad.material.map = new THREE.TextureLoader().load('https://threejs.org/examples/textures/bricks/px.jpg');
  earthPad.material.map.wrapS = earthPad.material.map.wrapT = THREE.RepeatWrapping;
  earthPad.material.map.repeat.set(2, 2);

  return { update: (dt, elapsed) => {} };
}