export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Refine hero camera framing
  camera.position.set(2.5, 1.8, 5);
  controls.target.set(0, 0.5, 0);

  // Add pendant lamp (emissive, focused on press bed)
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff8800, emissive: 0xff8800, emissiveIntensity: 1.5 })
  );
  lamp.position.set(0, 2.5, 0);
  lamp.userData.isLight = true;
  scene.add(lamp);
  registry.lamp = lamp;

  // Add subtle ambient glow to press bed
  const pressBedGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8, emissive: 0x111111, emissiveIntensity: 0.3 })
  );
  pressBedGlow.position.set(0, 0.25, 0);
  pressBedGlow.rotation.x = -Math.PI / 2;
  registry.pressBase.add(pressBedGlow);
  registry.pressBedGlow = pressBedGlow;

  // Add fine details: type case grid lines, brayer texture, poster accents
  const gridLine = new THREE.Mesh(
    new THREE.BoxGeometry(0.01, 0.1, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.6, metalness: 0.8 })
  );
  for (let i = 0; i < 5; i++) {
    const line = gridLine.clone();
    line.position.set(-2.8 + i * 0.2, 0.75, -0.3);
    registry.typeCaseGrid.add(line);
  }
  for (let j = 0; j < 5; j++) {
    const line = gridLine.clone();
    line.position.set(-2.8, 0.75, -0.3 + j * 0.2);
    line.rotation.z = Math.PI / 2;
    registry.typeCaseGrid.add(line);
  }

  // Add poster accent colors (initial vermilion)
  const posterAccent = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.6),
    new THREE.MeshStandardMaterial({ color: 0xcc0000, roughness: 0.8, metalness: 0.1 })
  );
  posterAccent.position.set(-1.2, 0.1, 0);
  posterAccent.rotation.x = -Math.PI / 2;
  registry.poster1.add(posterAccent);
  registry.posterAccent1 = posterAccent;

  const posterAccent2 = posterAccent.clone();
  posterAccent2.position.x = -0.4;
  registry.poster2.add(posterAccent2);
  registry.posterAccent2 = posterAccent2;

  const posterAccent3 = posterAccent.clone();
  posterAccent3.position.x = 0.4;
  registry.poster3.add(posterAccent3);
  registry.posterAccent3 = posterAccent3;

  const posterAccent4 = posterAccent.clone();
  posterAccent4.position.x = 1.2;
  registry.poster4.add(posterAccent4);
  registry.posterAccent4 = posterAccent4;

  // UI: Cylinder Carriage Slider
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (val) => {
    registry.cylinderGroup.position.x = val;
    registry.crank.rotation.z = val * 2 * Math.PI; // Spin handwheel
  });

  // UI: Swap Ink Color Button
  let inkColorIndex = 0;
  const colors = [0xcc0000, 0x003366, 0xcc8800]; // vermilion, Prussian blue, ochre
  ui.addButton('Swap Ink Color', () => {
    inkColorIndex = (inkColorIndex + 1) % 3;
    const color = colors[inkColorIndex];
    registry.marbleSlab.material.color.set(color);
    registry.brayer.material.color.set(color);
    registry.posterAccent1.material.color.set(color);
    registry.posterAccent2.material.color.set(color);
    registry.posterAccent3.material.color.set(color);
    registry.posterAccent4.material.color.set(color);
  });

  // UI: Work Pendant Lamp Toggle
  ui.addToggle('Work Pendant Lamp', true, (on) => {
    registry.lamp.visible = on;
    registry.pressBedGlow.material.emissiveIntensity = on ? 0.3 : 0;
  });

  // Optional: Smooth animation for cylinder movement
  return {
    update(dt, elapsed) {
      // No animation needed for now; UI controls handle all motion
    }
  };
}