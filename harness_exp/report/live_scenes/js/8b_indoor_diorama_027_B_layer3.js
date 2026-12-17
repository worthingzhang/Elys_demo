export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const tableTop = registry.mainStructure.children[0];
  tableTop.material = new THREE.MeshStandardMaterial({ color: 0x008000, metalness: 0, roughness: 0.1, emissive: 0x002000, emissiveIntensity: 0.3 });

  const pockets = [];
  const pocketGeo = new THREE.CircleGeometry(0.05, 8);
  const pocketMat = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.7 });
  for (let i = 0; i < 6; i++) {
    const p = new THREE.Mesh(pocketGeo, pocketMat);
    p.position.set(0.125 * (i % 2 ? 1 : -1), 0, 0.125 * (i < 3 ? 1 : -1));
    p.position.y = -0.05;
    tableTop.add(p);
    pockets.push(p);
  }

  const balls = [];
  const ballGeo = new THREE.SphereGeometry(0.08, 16, 8);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 0.8, roughness: 0.1 });
  const ballMatWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.1 });
  const ballMatColored = new THREE.MeshStandardMaterial({ color: 0x0000ff, metalness: 0.8, roughness: 0.1, emissive: 0x0000ff, emissiveIntensity: 0.5 });
  const ballMatColored2 = new THREE.MeshStandardMaterial({ color: 0x00ff00, metalness: 0.8, roughness: 0.1, emissive: 0x00ff00, emissiveIntensity: 0.5 });
  const ballMatColored3 = new THREE.MeshStandardMaterial({ color: 0xff0000, metalness: 0.8, roughness: 0.1, emissive: 0xff0000, emissiveIntensity: 0.5 });

  const ballColors = [
    0x0000ff, 0x00ff00, 0xff0000, 0x0000ff, 0x00ff00, 0xff0000,
    0x0000ff, 0x00ff00, 0xff0000, 0x0000ff, 0x00ff00, 0xff0000,
    0x0000ff, 0x00ff00, 0xff0000
  ];

  const ballMaterials = [
    ballMatWhite, ballMatWhite, ballMatWhite, ballMatWhite, ballMatWhite,
    ballMatWhite, ballMatWhite, ballMatWhite, ballMatWhite, ballMatWhite,
    ballMatWhite, ballMatWhite, ballMatWhite, ballMatWhite, ballMatWhite
  ];

  for (let i = 0; i < 15; i++) {
    const ball = new THREE.Mesh(ballGeo, ballMat);
    const mat = i < 15 ? ballMatColored : ballMatWhite;
    ball.position.set(0, 0, 0);
    ball.position.x = 0.125 * (i % 5 - 2);
    ball.position.z = 0.125 * Math.floor(i / 5) - 1;
    ball.position.y = 0.08;
    tableTop.add(ball);
    balls.push(ball);
  }

  const rack = new THREE.Group();
  rack.position.y = 0.1;
  rack.position.z = -2.5;
  const rackGeo = new THREE.BoxGeometry(0.3, 1.2, 0.8);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x654321 });
  const rackMesh = new THREE.Mesh(rackGeo, rackMat);
  rackMesh.position.y = 0.6;
  rack.add(rackMesh);
  registry.mainStructure.add(rack);

  const cues = [];
  const cueGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8);
  const cueMat = new THREE.MeshStandardMaterial({ color: 0x654321 });
  for (let i = 0; i < 4; i++) {
    const cue = new THREE.Mesh(cueGeo, cueMat);
    cue.position.set(0, 0, 0);
    cue.position.x = 0.125 * (i % 2 ? 1 : -1);
    cue.position.z = 0.125 * (i < 2 ? 1 : -1);
    cue.position.y = 0.6;
    rack.add(cue);
    cues.push(cue);
  }

  const lamp = new THREE.Group();
  lamp.position.y = 0.5;
  lamp.position.z = -1.5;
  const lampRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5), new THREE.MeshStandardMaterial({ color: 0x999999 }));
  lampRod.position.y = 0.75;
  lamp.add(lampRod);
  registry.lights.add(lamp);

  const light1 = new THREE.DirectionalLight(0xffcc00, 1);
  light1.position.set(0, 2, 0);
  light1.castShadow = true;
  light1.shadow.mapSize.set(1024, 1024);
  light1.shadow.bias = -0.0001;
  scene.add(light1);

  ui.addButton('Break Rack Formation', () => {
    balls.forEach(ball => {
      const x = (Math.random() - 0.5) * 2;
      const z = (Math.random() - 0.5) * 2;
      ball.position.set(x, 0.08, z);
    });
  });

  ui.addToggle('Three-Shade Lamp', true, (val) => {
    const lamp = registry.lights;
    lamp.visible = val;
  });

  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, (val) => {
    cues[0].rotation.x = val * 0.0174533;
  });

  return { update(dt, elapsed) {} };
}