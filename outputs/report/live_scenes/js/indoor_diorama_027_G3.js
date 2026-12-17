export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, BufferGeometry, BufferAttribute, Color, Vector3, Math } = THREE;
  const { sRGBEncoding, PCFSoftShadowMap } = renderer.outputEncoding;

  // Enable shadows
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  // Ground & Table
  const floor = new Mesh(new BoxGeometry(10, 0.1, 10), new MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.8 }));
  floor.position.y = 0; floor.receiveShadow = true; scene.add(floor);
  const table = new Group(); table.userData.isGround = true;
  const tableTop = new Mesh(new BoxGeometry(2.5, 0.02, 2.5), new MeshStandardMaterial({ color: 0x008000, metalness: 0, roughness: 0.2 }));
  tableTop.position.y = 0.01; table.add(tableTop);
  const legs = [];
  for (let i = 0; i < 4; i++) {
    const leg = new Mesh(new CylinderGeometry(0.1, 0.1, 0.6, 8), new MeshStandardMaterial({ color: 0x8B4513 }));
    leg.position.set(0.5 * (i % 2 ? -1 : 1), -0.3, 0.5 * (i < 2 ? -1 : 1));
    leg.position.y = -0.3; leg.castShadow = true;
    table.add(leg);
    legs.push(leg);
  }
  table.position.y = 0.01; table.position.z = 0; table.position.x = 0;
  scene.add(table);

  // Table pockets
  const pockets = [];
  const pocketGeo = new CylinderGeometry(0.05, 0.05, 0.1, 8);
  const pocketMat = new MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 6; i++) {
    const p = new Mesh(pocketGeo, pocketMat);
    p.position.set(0.5 * (i % 2 ? -1 : 1), -0.05, 0.5 * (i < 2 ? -1 : 1));
    p.position.y = -0.05; p.castShadow = true;
    table.add(p);
    pockets.push(p);
  }

  // Cue Rack
  const rack = new Group();
  rack.position.y = 0.5; rack.position.z = -1.5;
  const rackBack = new Mesh(new BoxGeometry(0.8, 1.2, 0.1), new MeshStandardMaterial({ color: 0x8B4513 }));
  rackBack.position.y = 0.6; rack.add(rackBack);
  const rackSlots = [];
  for (let i = 0; i < 4; i++) {
    const slot = new Mesh(new BoxGeometry(0.05, 0.8, 0.05), new MeshStandardMaterial({ color: 0x8B4513 }));
    slot.position.set(0.1 * (i % 2 ? -1 : 1), 0.4, 0.1 * (i < 2 ? -1 : 1));
    rack.add(slot);
    rackSlots.push(slot);
  }
  scene.add(rack);

  // Cue Sticks
  const cues = [];
  const cueGeo = new CylinderGeometry(0.03, 0.03, 0.8, 8);
  const cueMat = new MeshStandardMaterial({ color: 0x8B4513 });
  for (let i = 0; i < 4; i++) {
    const cue = new Mesh(cueGeo, cueMat);
    cue.position.set(0.1 * (i % 2 ? -1 : 1), 0.4, 0.1 * (i < 2 ? -1 : 1));
    cue.position.y = 0.4; cue.castShadow = true;
    rack.add(cue);
    cues.push(cue);
  }

  // Cue Ball & Rack
  const balls = [];
  const ballGeo = new SphereGeometry(0.05, 8, 8);
  const ballMat = new MeshStandardMaterial({ color: 0x000000, metalness: 0.9, roughness: 0.1 });
  const rackGeo = new BoxGeometry(0.2, 0.2, 0.2);
  const rackMat = new MeshStandardMaterial({ color: 0x8B4513 });
  const rackMesh = new Mesh(rackGeo, rackMat);
  rackMesh.position.y = 0.1; rackMesh.position.z = -0.5; rackMesh.position.x = 0;
  rackMesh.rotation.x = Math.PI / 2;
  table.add(rackMesh);

  // Ball positions
  const ballPos = [
    [-0.2, 0.05, 0.2], [0.2, 0.05, 0.2], [-0.2, 0.05, -0.2], [0.2, 0.05, -0.2],
    [-0.2, -0.05, 0.2], [0.2, -0.05, 0.2], [-0.2, -0.05, -0.2], [0.2, -0.05, -0.2],
    [0, 0.05, 0.2], [0, 0.05, -0.2], [0, -0.05, 0.2], [0, -0.05, -0.2],
    [0, 0.05, 0], [0, -0.05, 0], [0, 0, 0.05], [0, 0, -0.05]
  ];
  for (let i = 0; i < 16; i++) {
    const ball = new Mesh(ballGeo, ballMat);
    ball.position.set(ballPos[i][0], ballPos[i][1], ballPos[i][2]);
    ball.position.y = 0.05; ball.castShadow = true;
    table.add(ball);
    balls.push(ball);
  }

  // Lamp
  const lamp = new Group(); lamp.userData.floating = true;
  const lampRod = new Mesh(new CylinderGeometry(0.05, 0.05, 0.5, 8), new MeshStandardMaterial({ color: 0x996600 }));
  lampRod.position.y = 0.25; lamp.add(lampRod);
  const lampShades = [];
  const shadeGeo = new ConeGeometry(0.1, 0.15, 8);
  const shadeMat = new MeshStandardMaterial({ color: 0x008000, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 3; i++) {
    const shade = new Mesh(shadeGeo, shadeMat);
    shade.position.set(0.1 * (i % 2 ? -1 : 1), 0, 0.1 * (i < 2 ? -1 : 1));
    shade.position.y = 0.25; shade.castShadow = true;
    lamp.add(shade);
    lampShades.push(shade);
  }
  lamp.position.y = 0.25; lamp.position.z = 0; lamp.position.x = 0;
  scene.add(lamp);

  // Lights
  const light1 = new THREE.DirectionalLight(0x00FF00, 2);
  light1.position.set(0, 1, 0.5); light1.castShadow = true; light1.shadow.mapSize.set(1024, 1024);
  scene.add(light1);
  const light2 = new THREE.DirectionalLight(0x00FF00, 2);
  light2.position.set(0, 1, -0.5); light2.castShadow = true; light2.shadow.mapSize.set(1024, 1024);
  scene.add(light2);
  const light3 = new THREE.DirectionalLight(0x00FF00, 2);
  light3.position.set(0.5, 1, 0); light3.castShadow = true; light3.shadow.mapSize.set(1024, 1024);
  scene.add(light3);

  // Camera
  camera.position.set(0, 2, 5);
  controls.update();

  // UI
  ui.addToggle('Three-Shade Lamp', true, () => {
    lampShades.forEach(s => s.material.opacity = ui.value ? 0.8 : 0.1);
    light1.intensity = ui.value ? 2 : 0;
    light2.intensity = ui.value ? 2 : 0;
    light3.intensity = ui.value ? 2 : 0;
  });

  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, (val) => {
    const cue = cues[0];
    cue.rotation.x = -Math.PI / 2 + (val * Math.PI / 180);
  });

  ui.addButton('Break Rack Formation', () => {
    // Scatter balls
    const spread = 0.1;
    for (let i = 0; i < 16; i++) {
      const ball = balls[i];
      const angle = Math.random() * Math.PI * 2;
      ball.position.x = Math.cos(angle) * 0.8 + Math.random() * 0.1 - 0.05;
      ball.position.z = Math.sin(angle) * 0.8 + Math.random() * 0.1 - 0.05;
      ball.position.y = 0.05;
    }
  });

  // Finalize
  scene.add(table);
  scene.add(rack);
  scene.add(lamp);
  scene.add(floor);
  scene.add(light1);
  scene.add(light2);
  scene.add(light3);
}