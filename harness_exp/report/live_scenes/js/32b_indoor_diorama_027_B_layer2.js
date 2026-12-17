export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const { mainStructure, cueRackFrame, lampRod, ground } = registry;

  // Pool Table Felt & Rails
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 6, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x006600, roughness: 0.3, metalness: 0.1 })
  );
  felt.rotation.x = -Math.PI / 2;
  felt.position.set(0, 0.05, 0);
  mainStructure.add(felt);
  registry.felt = felt;

  const railGeometry = new THREE.BoxGeometry(0.1, 0.2, 0.1);
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 });
  const rails = [];
  for (let i = 0; i < 4; i++) {
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    const x = i % 2 === 0 ? -1.5 : 1.5;
    const z = i < 2 ? -3.0 : 3.0;
    rail.position.set(x, 0.1, z);
    rail.rotation.z = i % 2 === 0 ? 0 : Math.PI / 2;
    rail.rotation.x = i < 2 ? 0 : Math.PI / 2;
    mainStructure.add(rail);
    rails.push(rail);
  }

  // Pockets (6 recessed openings)
  const pocketGeometry = new THREE.CylinderGeometry(0.1, 0.05, 0.1, 16);
  const pocketMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  const pockets = [];
  const pocketPositions = [
    [-1.5, 0.1, -3.0], [1.5, 0.1, -3.0], [-1.5, 0.1, 3.0], [1.5, 0.1, 3.0],
    [-1.5, 0.1, 0], [1.5, 0.1, 0]
  ];
  for (const pos of pocketPositions) {
    const pocket = new THREE.Mesh(pocketGeometry, pocketMaterial);
    pocket.position.set(pos[0], pos[1], pos[2]);
    pocket.rotation.x = Math.PI / 2;
    mainStructure.add(pocket);
    pockets.push(pocket);
  }

  // Billiard Balls (16 total: 15 racked + 1 cue ball)
  const ballRadius = 0.08;
  const ballMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });
  const balls = [];
  const ballColors = [
    0x000000, 0x0000ff, 0x00ff00, 0x00ffff, 0xff0000, 0xff00ff, 0xffff00,
    0x0000ff, 0x00ff00, 0x00ffff, 0xff0000, 0xff00ff, 0xffff00, 0x0000ff,
    0x00ff00, 0xffffff
  ];
  const ballPositions = [
    [0, 0.08, 0], [0.1, 0.08, 0.1], [0.2, 0.08, 0.2], [0.3, 0.08, 0.3],
    [0.4, 0.08, 0.4], [0.5, 0.08, 0.5], [0.6, 0.08, 0.6], [0.7, 0.08, 0.7],
    [0.8, 0.08, 0.8], [0.9, 0.08, 0.9], [1.0, 0.08, 1.0], [1.1, 0.08, 1.1],
    [1.2, 0.08, 1.2], [1.3, 0.08, 1.3], [1.4, 0.08, 1.4], [0, 0.08, 0]
  ];
  for (let i = 0; i < 16; i++) {
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(ballRadius, 16, 16),
      new THREE.MeshStandardMaterial({ color: ballColors[i], roughness: 0.3, metalness: 0.5 })
    );
    ball.position.set(ballPositions[i][0], ballPositions[i][1], ballPositions[i][2]);
    mainStructure.add(ball);
    balls.push(ball);
  }
  registry.balls = balls;

  // Cue Rack Slots & Chalk Shelf
  const slotGeometry = new THREE.BoxGeometry(0.05, 0.5, 0.05);
  const slotMaterial = new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 });
  const slots = [];
  for (let i = 0; i < 4; i++) {
    const slot = new THREE.Mesh(slotGeometry, slotMaterial);
    slot.position.set(3.5, 0.5 + i * 0.2, 0);
    cueRackFrame.add(slot);
    slots.push(slot);
  }
  const chalkShelf = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.05, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 })
  );
  chalkShelf.position.set(3.5, 1.5, 0);
  cueRackFrame.add(chalkShelf);
  registry.chalkShelf = chalkShelf;

  // Three-Shade Lamp
  const shadeGeometry = new THREE.ConeGeometry(0.3, 0.5, 16);
  const shadeMaterial = new THREE.MeshStandardMaterial({ color: 0x006600, roughness: 0.3, metalness: 0.5 });
  const shades = [];
  for (let i = 0; i < 3; i++) {
    const shade = new THREE.Mesh(shadeGeometry, shadeMaterial);
    shade.position.set(0, 2.5, -0.2 + i * 0.4);
    shade.rotation.x = -Math.PI / 2;
    lampRod.add(shade);
    shades.push(shade);
  }
  registry.lampShades = shades;

  // Lamp Spotlights (userData.floating = true)
  const spotlight = new THREE.SpotLight(0xffffaa, 1.5, 10, Math.PI / 4, 1, 0);
  spotlight.position.set(0, 2.5, -0.2);
  spotlight.castShadow = true;
  spotlight.shadow.mapSize.set(1024, 1024);
  spotlight.shadow.camera.near = 0.5;
  spotlight.shadow.camera.far = 10;
  spotlight.userData.floating = true;
  scene.add(spotlight);
  registry.lampSpotlight = spotlight;

  // Cue Stick (resting behind cue ball)
  const cueGeometry = new THREE.CylinderGeometry(0.02, 0.02, 1.5, 16);
  const cueMaterial = new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 });
  const cue = new THREE.Mesh(cueGeometry, cueMaterial);
  cue.position.set(0, 0.08, -0.5);
  cue.rotation.x = -Math.PI / 2;
  mainStructure.add(cue);
  registry.cueStick = cue;

  // UI Controls (placeholders for Stage 3)
  ui.addButton('Break Rack Formation', () => {});
  ui.addToggle('Three-Shade Lamp', true, () => {});
  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, () => {});
}