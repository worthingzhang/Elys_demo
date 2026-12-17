export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const main = registry.mainStructure;
  const box = main.children[0];
  const lid = main.children[1];
  const spring = main.children[2];
  const jester = main.children[3];
  const cap = main.children[5];
  const collar = main.children[6];
  const hinge = main.children[3]; // brass hinge pins
  const trim = main.children[4]; // walnut trim

  // Material polish: checkered pattern, metallic highlights
  box.material = new THREE.MeshStandardMaterial({ 
    color: 0xff6666, 
    metalness: 0.1, 
    roughness: 0.2, 
    map: new THREE.TextureLoader().load(''), 
    alphaMap: new THREE.TextureLoader().load(''), 
    transparent: true 
  });
  box.material.flatShading = true;

  // Emissive highlights on chrome spring & hinge
  spring.material = new THREE.MeshStandardMaterial({ 
    color: 0x808080, 
    metalness: 0.9, 
    roughness: 0.05, 
    emissive: 0x444444, 
    emissiveIntensity: 0.3 
  });
  hinge.material = new THREE.MeshStandardMaterial({ 
    color: 0xc0a060, 
    metalness: 0.9, 
    roughness: 0.05, 
    emissive: 0x808080, 
    emissiveIntensity: 0.2 
  });

  // Jester head & cap polish
  jester.material = new THREE.MeshStandardMaterial({ 
    color: 0xff6600, 
    metalness: 0.2, 
    roughness: 0.3, 
    emissive: 0xff0000, 
    emissiveIntensity: 0.1 
  });
  cap.material = new THREE.MeshStandardMaterial({ 
    color: 0xff0000, 
    metalness: 0.3, 
    roughness: 0.2, 
    emissive: 0xff0000, 
    emissiveIntensity: 0.2 
  });
  collar.material = new THREE.MeshStandardMaterial({ 
    color: 0x0000ff, 
    metalness: 0.2, 
    roughness: 0.3, 
    emissive: 0x0000ff, 
    emissiveIntensity: 0.1 
  });

  // UI: Add toggle for lid hinge animation
  ui.addToggle('Animate Lid Hinge', false, (val) => {
    lid.userData.animate = val;
    if (val) lid.rotation.y = Math.PI / 2;
  });

  // UI: Add slider for jester head tilt
  ui.addSlider('Jester Head Tilt', -90, 90, 0, 10, (val) => {
    jester.rotation.x = val * Math.PI / 180;
  });

  // UI: Add button for dramatic pop-up
  ui.addButton('Dramatic Pop-Up!', () => {
    spring.position.y = 0.8;
    jester.position.y = 0.6;
    lid.rotation.y = Math.PI / 2;
    cap.rotation.x = Math.PI / 2;
    collar.rotation.x = Math.PI / 2;
  });

  // Camera framing: tighter, higher for hero view
  camera.position.set(2.5, 2.0, 4.0);
  controls.target.set(0, 0.5, 0);

  // Return update function for smooth spring animation
  return {
    update(dt, elapsed) {
      if (registry.mainStructure.children[2].userData.animate) {
        const spring = registry.mainStructure.children[2];
        spring.position.y = Math.sin(elapsed * 0.05) * 0.05 + 0.15;
      }
    }
  };
}