export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Polish materials: add subtle emissive glow to lamp and ink tins
  registry.lamp.color.set(0xFFA500);
  registry.lamp.intensity = 1.5;

  // Add subtle ambient occlusion to press base and frames
  registry.pressBase.material.roughness = 0.7;
  registry.pressFrameLeft.material.roughness = 0.7;
  registry.pressFrameRight.material.roughness = 0.7;

  // Add fine details: wear marks on press cylinder
  const wearMaterial = new THREE.MeshStandardMaterial({
    color: 0x333333,
    roughness: 0.6,
    metalness: 0.8,
    emissive: 0x111111,
    emissiveIntensity: 0.1
  });
  registry.pressCylinder.material = wearMaterial;

  // Add subtle texture to type-case grid blocks
  registry.typeCaseGrid.children.forEach(block => {
    block.material.roughness = 0.3;
    block.material.metalness = 0.9;
  });

  // Add geometric patterns to posters (using vertex colors for simplicity)
  const posterPattern = (mesh) => {
    const geom = mesh.geometry;
    const positions = geom.attributes.position.array;
    const colors = [];
    for (let i = 0; i < positions.length; i += 3) {
      const x = positions[i], z = positions[i + 2];
      const dist = Math.sqrt(x * x + z * z);
      colors.push(dist < 0.2 ? 0.8 : 0.2, dist < 0.2 ? 0.8 : 0.2, 0.0);
    }
    geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(colors), 3));
    mesh.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.8,
      metalness: 0.1
    });
  };
  [registry.poster1, registry.poster2, registry.poster3, registry.poster4].forEach(posterPattern);

  // Refine camera framing for hero shot
  camera.position.set(2.5, 2.5, 6.0);
  controls.target.set(0, 0.5, 0);

  // UI: Cylinder Carriage Slider (enhanced)
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (val) => {
    registry.pressCarriage.position.x = val;
    registry.pressCrankWheel.rotation.z = val * 2;
  });

  // UI: Swap Ink Color Button (enhanced with poster patterns)
  ui.addButton('Swap Ink Color', () => {
    const colors = [0xFF0000, 0x0000FF, 0xFFA500];
    let idx = 0;
    if (registry.inkTin1 && registry.inkTin2) {
      idx = (idx + 1) % colors.length;
      registry.inkTin1.material.color.set(colors[idx]);
      registry.inkTin2.material.color.set(colors[idx]);
      registry.inkingSlab.material.color.set(colors[idx]);
      registry.brayer.material.color.set(colors[idx]);
      registry.poster1.material.color.set(colors[idx]);
      registry.poster2.material.color.set(colors[idx]);
      registry.poster3.material.color.set(colors[idx]);
      registry.poster4.material.color.set(colors[idx]);
    }
  });

  // UI: Work Pendant Lamp Toggle (enhanced)
  ui.addToggle('Work Pendant Lamp', true, (on) => {
    registry.lamp.intensity = on ? 1.5 : 0;
  });

  // Optional: smooth animation for cylinder rotation
  return {
    update(dt, elapsed) {
      // Optional: subtle pulsing glow on lamp
      registry.lamp.intensity = 1.5 + 0.5 * Math.sin(elapsed * 0.5);
    }
  };
}