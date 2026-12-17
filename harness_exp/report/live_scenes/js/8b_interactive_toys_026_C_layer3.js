export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;
  const massGroup = registry.massGroup;
  const springGroup = registry.springGroup;
  const mountGroup = registry.mountGroup;
  const flagGroup = registry.flagGroup;

  // Material polish: Add emissive highlights to springs and mounts
  const springMat = springGroup.children[0].material;
  springMat.emissive = new THREE.Color(0x444444);
  springMat.emissiveIntensity = 0.3;
  springMat.metalness = 0.9;
  springMat.roughness = 0.1;

  const mountMat = mountGroup.children[0].material;
  mountMat.emissive = new THREE.Color(0x444444);
  mountMat.emissiveIntensity = 0.2;

  // Add subtle glow to phase flags
  const flagMat = flagGroup.children[0].material;
  flagMat.emissive = new THREE.Color(0x00ff00);
  flagMat.emissiveIntensity = 0.5;

  // Refine camera framing for hero view
  camera.position.set(0, 3.5, 12);
  controls.target.set(0, 0.1, 0);

  // Add UI controls for spring tension and damping
  ui.addSlider('Spring Tension', 0, 2, 1, 0.1, (val) => {
    const tension = val;
    springGroup.children.forEach(spring => {
      spring.scale.y = 1 + tension * 0.1;
    });
  });

  ui.addSlider('Damping', 0, 1, 0.5, 0.1, (val) => {
    const damping = val;
    massGroup.children[0].material.metalness = 0.8 + damping * 0.2;
    massGroup.children[1].material.metalness = 0.8 + damping * 0.2;
  });

  ui.addToggle('Show Spring Coils', true, (val) => {
    springGroup.children.forEach(spring => {
      spring.visible = val;
    });
  });

  ui.addToggle('Show Mount Collars', true, (val) => {
    mountGroup.children.forEach(mount => {
      mount.visible = val;
    });
  });

  ui.addToggle('Show Phase Flags', true, (val) => {
    flagGroup.visible = val;
  });

  // Return update function for smooth animation
  return {
    update(dt, elapsed) {
      const t = elapsed * 0.005;
      const phase = t * 0.5;
      const cosPhase = Math.cos(phase);
      const sinPhase = Math.sin(phase);

      // Apply oscillation with phase modulation
      massGroup.children[0].position.x = 0.5 * cosPhase * (1 + 0.1 * Math.sin(t * 0.3));
      massGroup.children[1].position.x = 0.5 * cosPhase * (1 + 0.1 * Math.sin(t * 0.3));

      // Animate phase flags
      flagGroup.children[0].rotation.z = phase + Math.PI / 2;
      flagGroup.children[1].rotation.z = phase - Math.PI / 2;

      // Add subtle spring compression animation
      springGroup.children.forEach((spring, i) => {
        spring.scale.y = 1 + 0.1 * Math.sin(t * 0.5 + i * Math.PI / 3);
      });
    }
  };
}