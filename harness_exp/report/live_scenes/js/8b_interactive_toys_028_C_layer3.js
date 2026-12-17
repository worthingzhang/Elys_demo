export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, fluidPool, spikesGroup, ground } = registry;
  const rimLEDs = mainStructure.children[4];

  // Polish materials: add specular rim to spikes, enhance fluid gloss
  for (let i = 0; i < spikesGroup.children.length; i++) {
    spikesGroup.children[i].material.metalness = 0.95;
    spikesGroup.children[i].material.roughness = 0.02;
  }
  fluidPool.material.metalness = 1;
  fluidPool.material.roughness = 0.05;

  // Enhance rim LEDs: brighter, color-synced to hue slider
  for (let i = 0; i < rimLEDs.children.length; i++) {
    rimLEDs.children[i].material.emissiveIntensity = 3;
    rimLEDs.children[i].material.emissive = 0x000000;
  }

  // Add UI: Pulse Mode (animates spikes with wave)
  ui.addToggle('Magnetic Pulse Mode', true, (val) => {
    const pulse = val ? 0.05 : 0;
    for (let i = 0; i < spikesGroup.children.length; i++) {
      spikesGroup.children[i].scale.set(pulse, pulse, pulse);
    }
  });

  // Add UI: Fluid Density (affects spike height)
  ui.addSlider('Fluid Density', 0.1, 2.0, 1.2, 0.05, (val) => {
    const scale = val / 2; // 0.1-2.0 → 0.05-1.0
    for (let i = 0; i < spikesGroup.children.length; i++) {
      spikesGroup.children[i].scale.set(scale, scale, scale);
    }
  });

  // Add UI: Ambient Light Intensity
  ui.addSlider('Ambient Light', 0.1, 2.0, 1.0, 0.1, (val) => {
    registry.lights.ambient.intensity = val;
  });

  // Hero camera framing: tighter, higher for dramatic rear angle
  camera.position.set(0, 2.2, 5.5);
  controls.target.set(0, 0.6, 0);

  // Return update function for pulse animation
  return {
    update(dt, elapsed) {
      if (registry.pulseMode) {
        const pulse = Math.sin(elapsed * 0.5) * 0.05;
        for (let i = 0; i < spikesGroup.children.length; i++) {
          spikesGroup.children[i].scale.set(pulse, pulse, pulse);
        }
      }
    }
  };
}