export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine hero camera for dynamic 3/4 view
  camera.position.set(5, 1.5, 6);
  controls.target.set(0, 0.5, 0);

  // Add fine visual details: millimeter scale markings on front fascia
  const scaleMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.05, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.8 })
  );
  const scaleGroup = new THREE.Group();
  for (let x = -3.8; x <= 3.8; x += 0.1) {
    const mark = scaleMark.clone();
    mark.position.set(x, 0.1, 0.25);
    scaleGroup.add(mark);
  }
  registry.scaleMarks = scaleGroup;
  scene.add(scaleGroup);

  // Add emissive highlights to phase flags for visibility
  const flagMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, emissive: 0x000000, emissiveIntensity: 0.3 });
  registry.flag1.material = flagMaterial;
  registry.flag2.material = flagMaterial;

  // Add subtle ambient occlusion lighting for depth
  const aoLight = new THREE.HemisphereLight(0x000000, 0x000000, 0.1);
  scene.add(aoLight);

  // UI: Normal Mode Phase Slider (0-360°)
  ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, (phase) => {
    const rad = phase * Math.PI / 180;
    const amp = 1.0;
    registry.mass1.position.x = -2.0 + amp * Math.cos(rad);
    registry.mass2.position.x = 2.0 + amp * Math.sin(rad);
    registry.flag1.position.x = registry.mass1.position.x;
    registry.flag2.position.x = registry.mass2.position.x;
    // Recompute spring lengths
    const leftLen = Math.abs(registry.mass1.position.x + 3.8);
    const centerLen = Math.abs(registry.mass2.position.x - registry.mass1.position.x);
    const rightLen = Math.abs(3.8 - registry.mass2.position.x);
    registry.leftSpring.scale.z = leftLen * 2;
    registry.centerSpring.scale.z = centerLen * 2;
    registry.rightSpring.scale.z = rightLen * 2;
  });

  // UI: Anti-Phase / In-Phase Toggle
  ui.addToggle('Anti-Phase / In-Phase', false, (antiPhase) => {
    const phase = antiPhase ? 180 : 0;
    const rad = phase * Math.PI / 180;
    const amp = 1.0;
    registry.mass1.position.x = -2.0 + amp * Math.cos(rad);
    registry.mass2.position.x = 2.0 + amp * Math.sin(rad);
    registry.flag1.position.x = registry.mass1.position.x;
    registry.flag2.position.x = registry.mass2.position.x;
    // Recompute spring lengths
    const leftLen = Math.abs(registry.mass1.position.x + 3.8);
    const centerLen = Math.abs(registry.mass2.position.x - registry.mass1.position.x);
    const rightLen = Math.abs(3.8 - registry.mass2.position.x);
    registry.leftSpring.scale.z = leftLen * 2;
    registry.centerSpring.scale.z = centerLen * 2;
    registry.rightSpring.scale.z = rightLen * 2;
  });

  // UI: Auto Oscillate Toggle
  ui.addToggle('Auto Oscillate', true, (autoOscillate) => {
    registry.autoOscillate = autoOscillate;
  });

  // Optional: Return update function for smooth motion
  return {
    update(dt, elapsed) {
      if (!registry.autoOscillate) return;
      const t = elapsed * 0.01;
      const amp = 1.0;
      const phase1 = Math.sin(t * 0.5);
      const phase2 = Math.sin(t * 0.5 + Math.PI); // Anti-phase for demo
      registry.mass1.position.x = -2.0 + amp * phase1;
      registry.mass2.position.x = 2.0 + amp * phase2;
      registry.flag1.position.x = registry.mass1.position.x;
      registry.flag2.position.x = registry.mass2.position.x;
      // Update spring lengths
      const leftLen = Math.abs(registry.mass1.position.x + 3.8);
      const centerLen = Math.abs(registry.mass2.position.x - registry.mass1.position.x);
      const rightLen = Math.abs(3.8 - registry.mass2.position.x);
      registry.leftSpring.scale.z = leftLen * 2;
      registry.centerSpring.scale.z = centerLen * 2;
      registry.rightSpring.scale.z = rightLen * 2;
    }
  };
}