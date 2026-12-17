export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const ground = new THREE.PlaneGeometry(10, 10);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.8 });
  add(ground, groundMat, 0, 0, 0, scene);
  scene.background = new THREE.Color(0x1a1a1a);

  const hemiLight = new THREE.HemisphereLight(0x333333, 0x111111, 0.5);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(5, 5, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  const table = new THREE.Group();
  table.userData.isGround = true;
  scene.add(table);

  const tableTop = new THREE.PlaneGeometry(2.5, 1.5, 10, 10);
  const feltMat = new THREE.MeshStandardMaterial({ color: 0x006600, roughness: 0.3 });
  add(tableTop, feltMat, 0, 0.05, 0, table);

  const legGeo = new THREE.CylinderGeometry(0.08, 0.04, 0.5, 16);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 0.6 });
  add(legGeo, legMat, -1.2, 0, -0.75, table);
  add(legGeo, legMat, 1.2, 0, -0.75, table);
  add(legGeo, legMat, -1.2, 0, 0.75, table);
  add(legGeo, legMat, 1.2, 0, 0.75, table);

  const railGeo = new THREE.BoxGeometry(0.05, 0.1, 0.05);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x3a1a0a, roughness: 0.7 });
  for (let i = -1.2; i <= 1.2; i += 0.4) {
    add(railGeo, railMat, i, 0.05, -0.75, table);
    add(railGeo, railMat, i, 0.05, 0.75, table);
  }
  for (let i = -0.75; i <= 0.75; i += 0.4) {
    add(railGeo, railMat, -1.2, 0.05, i, table);
    add(railGeo, railMat, 1.2, 0.05, i, table);
  }

  const pocketGeo = new THREE.CylinderGeometry(0.08, 0.04, 0.05, 16);
  const pocketMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
  add(pocketGeo, pocketMat, -1.2, 0.05, -0.75, table);
  add(pocketGeo, pocketMat, 1.2, 0.05, -0.75, table);
  add(pocketGeo, pocketMat, -1.2, 0.05, 0.75, table);
  add(pocketGeo, pocketMat, 1.2, 0.05, 0.75, table);
  add(pocketGeo, pocketMat, 0, 0.05, -0.75, table);
  add(pocketGeo, pocketMat, 0, 0.05, 0.75, table);

  const balls = [];
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 });
  const ballGeo = new THREE.SphereGeometry(0.06, 16, 16);

  const rack = new THREE.Group();
  table.add(rack);

  const ballColors = [
    0x000000, 0x0000ff, 0x00ff00, 0xff0000, 0x00ffff, 0xff00ff, 0xffff00,
    0x0000ff, 0x00ff00, 0xff0000, 0x00ffff, 0xff00ff, 0xffff00, 0x0000ff,
    0x00ff00, 0xffffff
  ];

  const positions = [
    [0, 0, 0], [0.1, 0, 0], [0.2, 0, 0], [0.1, 0.1, 0], [0.2, 0.1, 0],
    [0.1, 0.2, 0], [0.2, 0.2, 0], [0.15, 0.3, 0], [0.25, 0.3, 0],
    [0.2, 0.4, 0], [0.3, 0.4, 0], [0.25, 0.5, 0], [0.35, 0.5, 0],
    [0.3, 0.6, 0], [0.4, 0.6, 0], [0.35, 0.7, 0]
  ];

  positions.forEach((pos, i) => {
    const ball = add(ballGeo, new THREE.MeshStandardMaterial({ color: ballColors[i] }), pos[0], 0.06, pos[1], rack);
    balls.push(ball);
  });

  const cueRack = new THREE.Group();
  cueRack.position.set(0, 0.5, 2.5);
  scene.add(cueRack);

  const rackFrame = new THREE.BoxGeometry(0.1, 0.5, 0.2);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 0.6 });
  add(rackFrame, rackMat, 0, 0, 0, cueRack);

  const cueGeo = new THREE.CylinderGeometry(0.02, 0.01, 0.8, 16);
  const cueMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 0.7 });
  for (let i = 0; i < 4; i++) {
    const cue = add(cueGeo, cueMat, -0.15 + i * 0.1, 0.25, 0, cueRack);
    cue.rotation.x = -Math.PI / 2;
  }

  const chalk = new THREE.BoxGeometry(0.05, 0.05, 0.05);
  add(chalk, new THREE.MeshStandardMaterial({ color: 0xffffff }), 0, 0.4, 0, cueRack);

  const lamp = new THREE.Group();
  lamp.userData.floating = true;
  lamp.position.set(0, 1.5, 0);
  scene.add(lamp);

  const rod = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 16);
  add(rod, new THREE.MeshStandardMaterial({ color: 0xc0a060 }), 0, 0, 0, lamp);

  const shadeGeo = new THREE.ConeGeometry(0.2, 0.3, 16);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x006600, roughness: 0.3, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 3; i++) {
    const shade = add(shadeGeo, shadeMat, 0, -0.1, -0.2 + i * 0.1, lamp);
    shade.rotation.x = -Math.PI / 2;
  }

  const spotLight = new THREE.SpotLight(0xffffaa, 2, 10, Math.PI / 4, 1);
  spotLight.position.set(0, 1.5, 0);
  spotLight.castShadow = true;
  spotLight.shadow.mapSize.set(1024, 1024);
  lamp.add(spotLight);

  const cueStick = add(new THREE.CylinderGeometry(0.01, 0.01, 0.8, 16), cueMat, 0, 0.06, -0.5, table);
  cueStick.rotation.x = -Math.PI / 2;
  cueStick.rotation.z = Math.PI / 2;

  ui.addButton('Break Rack Formation', () => {
    const randomPos = (min, max) => min + Math.random() * (max - min);
    balls.forEach(ball => {
      const x = randomPos(-1.1, 1.1);
      const z = randomPos(-0.6, 0.6);
      ball.position.set(x, 0.06, z);
    });
  });

  ui.addToggle('Three-Shade Lamp', true, (on) => {
    spotLight.intensity = on ? 2 : 0;
    lamp.children.forEach(child => {
      if (child.material) child.material.opacity = on ? 0.8 : 0.1;
    });
  });

  ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, (angle) => {
    cueStick.rotation.z = THREE.MathUtils.degToRad(angle);
  });

  camera.position.set(2, 2, 3);
  camera.lookAt(0, 0.5, 0);
}