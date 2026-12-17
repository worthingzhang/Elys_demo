export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, ground, lights, chute, judgesTower, landingApron, floodlights } = registry;

  // Snow specular on ground & structures
  ground.material.specular = 0x87CEEB;
  ground.material.metalness = 0.1;
  ground.material.roughness = 0.8;

  landingApron.material.specular = 0x87CEEB;
  landingApron.material.metalness = 0.2;
  landingApron.material.roughness = 0.9;

  chute.material.specular = 0x87CEEB;
  chute.material.metalness = 0.5;
  chute.material.roughness = 0.6;

  // Glow ice grooves
  if (chute.children[0]) chute.children[0].material.emissive = 0x00BFFF;
  if (chute.children[1]) chute.children[1].material.emissive = 0x00BFFF;
  if (chute.children[0]) chute.children[0].material.emissiveIntensity = 1.5;
  if (chute.children[1]) chute.children[1].material.emissiveIntensity = 1.5;

  // Glow windshields
  if (chute.children[2]) chute.children[2].material.emissive = 0x0000FF;
  if (chute.children[3]) chute.children[3].material.emissive = 0x0000FF;
  if (chute.children[2]) chute.children[2].material.emissiveIntensity = 2;
  if (chute.children[3]) chute.children[3].material.emissiveIntensity = 2;

  // Glow countdown bar
  if (chute.children[4]) chute.children[4].material.emissive = 0xffa500;
  if (chute.children[4]) chute.children[4].material.emissiveIntensity = 2;

  // Glow floodlights
  if (floodlights?.stanchionLeft) floodlights.stanchionLeft.material.emissive = 0xffa500;
  if (floodlights?.stanchionRight) floodlights.stanchionRight.material.emissive = 0xffa500;
  if (floodlights?.stanchionLeft) floodlights.stanchionLeft.material.emissiveIntensity = 2;
  if (floodlights?.stanchionRight) floodlights.stanchionRight.material.emissiveIntensity = 2;

  // Optional snow particles (safe to skip if error-prone)
  const particles = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ color: 0x87CEEB, size: 0.1, transparent: true, opacity: 0.6 })
  );
  particles.position.y = -1;
  scene.add(particles);

  // Safe particle setup
  const positions = [];
  for (let i = 0; i < 1000; i++) {
    positions.push(
      (Math.random() - 0.5) * 100,
      (Math.random() - 0.5) * 100,
      (Math.random() - 0.5) * 100
    );
  }
  particles.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  particles.geometry.attributes.position.needsUpdate = true;

  // Safe animation
  const animateSnow = () => {
    particles.rotation.x += 0.001;
    particles.rotation.y += 0.001;
    particles.rotation.z += 0.001;
    particles.position.y = Math.sin(Date.now() * 0.001) * 0.5;
  };

  // UI controls
  ui.addToggle('Snow Specular Glow', true, () => {
    ground.material.specular = 0x87CEEB;
    landingApron.material.specular = 0x87CEEB;
    chute.material.specular = 0x87CEEB;
  });

  ui.addSlider('Windshield Glow', 0, 3, 1, 0.5, (val) => {
    if (chute.children[2]) chute.children[2].material.emissiveIntensity = val * 2;
    if (chute.children[3]) chute.children[3].material.emissiveIntensity = val * 2;
  });

  ui.addSlider('Floodlight Intensity', 0, 3, 1, 0.5, (val) => {
    if (floodlights?.stanchionLeft) floodlights.stanchionLeft.material.emissiveIntensity = val * 2;
    if (floodlights?.stanchionRight) floodlights.stanchionRight.material.emissiveIntensity = val * 2;
  });

  ui.addButton('Hero View (Top-Down)', () => {
    camera.position.set(0, 20, 30);
    controls.target.set(0, 0, 0);
  });

  ui.addButton('Hero View (Skier\'s POV)', () => {
    camera.position.set(0, 1, 10);
    controls.target.set(0, 0, 0);
  });

  return { update: (dt, elapsed) => {
    animateSnow();
  } };
}