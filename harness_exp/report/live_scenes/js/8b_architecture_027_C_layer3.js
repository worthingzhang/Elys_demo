export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const shells = registry.shells;
  const walls = registry.walls;
  const dirLight = scene.children.find(c => c.isDirectionalLight);

  // Add emissive ribbing to shells (only if material exists)
  shells.traverse(c => {
    if (c.material && c.material.emissive) {
      c.material.emissive.set(0x333333);
      c.material.emissiveIntensity = 0.3;
    }
  });

  // Add interior glow to walls (only if material exists)
  walls.traverse(c => {
    if (c.material && c.material.emissive) {
      c.material.emissive.set(0xFFA500);
      c.material.emissiveIntensity = 0.5;
    }
  });

  // Smooth sun rotation update
  const sunSpeed = 0.005;
  const sunUpdate = () => {
    dirLight.position.x += sunSpeed * Math.cos(dirLight.position.x * 0.01);
    dirLight.position.z += sunSpeed * Math.sin(dirLight.position.z * 0.01);
  };

  // UI: Toggle shell rib glow
  ui.addToggle('Shell Rib Glow', true, () => {
    shells.traverse(c => {
      if (c.material && c.material.emissive) {
        c.material.emissiveIntensity = c.material.emissiveIntensity === 0.3 ? 0.8 : 0.3;
      }
    });
  });

  // UI: Rotate shells for visual sweep
  ui.addSlider('Shell Rib Rotation', 0, 360, 0, 10, (val) => {
    shells.children.forEach(s => s.rotation.y = val * Math.PI / 180);
  });

  // UI: Adjust interior glow intensity
  ui.addSlider('Glass Interior Glow', 0, 1, 0.5, 0.1, (val) => {
    walls.traverse(c => {
      if (c.material && c.material.emissive) {
        c.material.emissiveIntensity = val;
      }
    });
  });

  // Camera framing
  camera.position.set(25, 35, 65);
  controls.target.set(0, 0, 0);

  // Ambient occlusion (fallback cube texture)
  scene.environment = new THREE.CubeTextureLoader().load([
    'https://threejs.org/examples/textures/uvgrid.png',
    'https://threejs.org/examples/textures/uvgrid.png',
    'https://threejs.org/examples/textures/uvgrid.png',
    'https://threejs.org/examples/textures/uvgrid.png',
    'https://threejs.org/examples/textures/uvgrid.png',
    'https://threejs.org/examples/textures/uvgrid.png'
  ]);

  // Return update function
  return { update: (dt, elapsed) => {
    sunUpdate();
  } };
}