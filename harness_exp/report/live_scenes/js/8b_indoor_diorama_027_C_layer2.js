export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const table = registry.mainStructure;
  const ground = registry.ground;
  const lamp = registry.lamp;
  const cueRack = table.children[1]; // rear rack

  // Add emerald felt bed (already in Layer1) and define pocket openings
  const pockets = [];
  const pocketGeo = new THREE.CircleGeometry(0.05, 8);
  const pocketMat = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 6; i++) {
    const pocket = new THREE.Mesh(pocketGeo, pocketMat);
    pocket.position.set(0, 0, 0);
    pocket.rotation.y = i * Math.PI / 3;
    pocket.position.x = 0.5 * Math.cos(i * Math.PI / 3);
    pocket.position.z = 0.5 * Math.sin(i * Math.PI / 3);
    table.add(pocket);
    pockets.push(pocket);
  }

  // Add billiard balls (16 total: 15 colored + 1 white)
  const balls = [];
  const ballGeo = new THREE.SphereGeometry(0.08, 16, 8);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const ballGroup = new THREE.Group();
  ballGroup.position.y = 0.08; // above felt
  for (let i = 0; i < 16; i++) {
    const ball = new THREE.Mesh(ballGeo, ballMat);
    ball.position.set(0, 0, 0);
    ball.position.x = 0.1 * (i % 5 - 2);
    ball.position.z = 0.1 * Math.floor(i / 5) - 2;
    ballGroup.add(ball);
    balls.push(ball);
  }
  table.add(ballGroup);

  // Add cue rack slots and cues
  const cueSlots = [];
  const slotGeo = new THREE.BoxGeometry(0.03, 0.1, 0.05);
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x654321 });
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(slotGeo, slotMat);
    slot.position.set(0, 0.6, 0);
    slot.position.x = 0.05 * (i - 1.5);
    slot.position.z = 0.05 * (i - 1.5);
    cueRack.add(slot);
    cueSlots.push(slot);
  }

  // Add cues
  const cueGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8);
  const cueMat = new THREE.MeshStandardMaterial({ color: 0x654321 });
  const cueGroup = new THREE.Group();
  cueGroup.position.y = 0.4;
  for (let i = 0; i < 4; i++) {
    const cue = new THREE.Mesh(cueGeo, cueMat);
    cue.position.set(0, 0, 0);
    cue.position.x = 0.05 * (i - 1.5);
    cue.position.z = 0.05 * (i - 1.5);
    cueGroup.add(cue);
  }
  cueRack.add(cueGroup);

  // Add lamp shades
  const shadeGeo = new THREE.ConeGeometry(0.05, 0.1, 8);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x008000, transparent: true, opacity: 0.7 });
  const shadeGroup = new THREE.Group();
  shadeGroup.position.y = 0.75;
  for (let i = 0; i < 3; i++) {
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    shade.position.set(0, 0, 0);
    shade.position.x = 0.05 * (i - 1);
    shadeGroup.add(shade);
  }
  lamp.add(shadeGroup);

  // Register new components
  registry.pockets = pockets;
  registry.balls = balls;
  registry.cueSlots = cueSlots;
  registry.cueGroup = cueGroup;
  registry.shadeGroup = shadeGroup;

  // UI Controls
  ui.addButton('Break Rack Formation', () => {
    balls.forEach(ball => ball.position.set(
      0.1 * (Math.random() * 2 - 1),
      0.08,
      0.1 * (Math.random() * 2 - 1)
    ));
  });
  ui.addToggle('Three-Shade Lamp', true, (val) => {
    const light1 = scene.children.find(c => c.isDirectionalLight);
    light1.enabled = val;
    const shades = shadeGroup.children;
    shades.forEach(s => s.material.opacity = val ? 0.7 : 0.1);
  });
  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, (val) => {
    const cue = cueGroup.children[0];
    cue.rotation.x = val * Math.PI / 180;
  });

  // Camera framing tweak
  camera.position.set(0, 1.8, 4.5);
  controls.target.set(0, 0.2, 0);
}