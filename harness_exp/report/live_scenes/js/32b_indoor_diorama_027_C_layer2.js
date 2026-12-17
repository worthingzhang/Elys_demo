export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  const mainStructure = registry.mainStructure;

  // Pool Table Felt (emerald green)
  const felt = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 6, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x006600, roughness: 0.3, metalness: 0.1 })
  );
  felt.rotation.x = -Math.PI / 2;
  felt.position.set(0, 0.05, 0);
  mainStructure.add(felt);
  registry.felt = felt;

  // Table Rails (cushioned side rails)
  const railGeometry = new THREE.BoxGeometry(0.1, 0.1, 6);
  const railMaterial = new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 });
  const rails = [];
  for (let i = 0; i < 2; i++) {
    const rail = new THREE.Mesh(railGeometry, railMaterial);
    rail.position.set(i === 0 ? -1.5 : 1.5, 0.05, 0);
    mainStructure.add(rail);
    rails.push(rail);
  }
  const endRailGeometry = new THREE.BoxGeometry(3, 0.1, 0.1);
  for (let i = 0; i < 2; i++) {
    const rail = new THREE.Mesh(endRailGeometry, railMaterial);
    rail.position.set(0, 0.05, i === 0 ? -3 : 3);
    mainStructure.add(rail);
  }

  // Pockets (6 dark recessed openings)
  const pocketGeometry = new THREE.CylinderGeometry(0.15, 0.05, 0.1, 16);
  const pocketMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  const pocketPositions = [
    [-1.4, 0.05, -2.9], [-1.4, 0.05, 2.9],
    [1.4, 0.05, -2.9], [1.4, 0.05, 2.9],
    [-1.4, 0.05, 0], [1.4, 0.05, 0]
  ];
  pocketPositions.forEach(pos => {
    const pocket = new THREE.Mesh(pocketGeometry, pocketMaterial);
    pocket.position.set(pos[0], pos[1], pos[2]);
    mainStructure.add(pocket);
  });

  // Billiard Balls (16 total: 15 racked + 1 cue ball)
  const ballGeometry = new THREE.SphereGeometry(0.08, 16, 16);
  const ballMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.8 });
  const balls = [];
  const ballPositions = [
    [0, 0.18, 0], // cue ball
    [0.1, 0.18, 0.2], [0.2, 0.18, 0.4], [0.3, 0.18, 0.6], [0.4, 0.18, 0.8],
    [0.1, 0.18, -0.2], [0.2, 0.18, -0.4], [0.3, 0.18, -0.6], [0.4, 0.18, -0.8],
    [0.2, 0.18, -1.0], [0.3, 0.18, -1.2], [0.4, 0.18, -1.4], [0.5, 0.18, -1.6],
    [0.6, 0.18, -1.8], [0.7, 0.18, -2.0]
  ];
  ballPositions.forEach(pos => {
    const ball = new THREE.Mesh(ballGeometry, ballMaterial);
    ball.position.set(pos[0], pos[1], pos[2]);
    mainStructure.add(ball);
    balls.push(ball);
  });
  registry.balls = balls;

  // Wall Cue Rack (4 cues + chalk shelf)
  const cueGeometry = new THREE.CylinderGeometry(0.03, 0.01, 1.2, 16);
  const cueMaterial = new THREE.MeshStandardMaterial({ color: 0x5c2a00, roughness: 0.7, metalness: 0.2 });
  const cueRack = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const cue = new THREE.Mesh(cueGeometry, cueMaterial);
    cue.position.set(3.5, 0.5 + i * 0.3, 0);
    cue.rotation.x = Math.PI / 2;
    cueRack.add(cue);
  }
  const chalkShelf = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.05, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.6 })
  );
  chalkShelf.position.set(3.5, 1.5, 0);
  cueRack.add(chalkShelf);
  registry.cueRack = cueRack;
  mainStructure.add(cueRack);

  // Suspended Lamp (3 green-glass shades)
  const lampShadeGeometry = new THREE.ConeGeometry(0.3, 0.5, 16);
  const lampShadeMaterial = new THREE.MeshStandardMaterial({ color: 0x006600, roughness: 0.2, metalness: 0.5 });
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 2.0, 0);
  lampGroup.userData.floating = true;
  for (let i = 0; i < 3; i++) {
    const shade = new THREE.Mesh(lampShadeGeometry, lampShadeMaterial);
    shade.position.set(i === 0 ? -0.5 : i === 1 ? 0 : 0.5, 0, 0);
    shade.rotation.x = -Math.PI / 2;
    lampGroup.add(shade);
  }
  mainStructure.add(lampGroup);
  registry.lampShades = lampGroup;

  // Camera tweak for better framing
  camera.position.set(5, 3, 7);
  controls.target.set(0, 0.5, 0);
}