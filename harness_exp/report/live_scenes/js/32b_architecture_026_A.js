export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  // Ground
  const ground = add(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.8 }), 0, 0, 0);
  ground.rotation.x = -Math.PI / 2;
  ground.userData.isGround = true;

  // Sky
  scene.background = new THREE.Color(0x0a1c3e);

  // Lights
  const hemi = new THREE.HemisphereLight(0x88aacc, 0x000000, 0.5);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(10, 10, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  // Floodlights (initially on)
  const floodlights = [];
  for (let i = 0; i < 4; i++) {
    const light = new THREE.SpotLight(0xffffaa, 1.5, 30, Math.PI / 6, 1);
    light.position.set(15 + i * 5, 10, -10);
    light.target.position.set(0, 0, 0);
    scene.add(light);
    scene.add(light.target);
    floodlights.push(light);
  }

  // Foundation terrace (snowy granite)
  const terrace = add(new THREE.BoxGeometry(20, 1, 10), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9, metalness: 0.1 }), 0, 0, 0);
  terrace.userData.isGround = true;

  // Twin angled concrete piers
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.7 });
  const pierGeo = new THREE.BoxGeometry(1, 8, 1);
  const pier1 = add(pierGeo, pierMat, -5, 0, 0);
  pier1.rotation.y = -Math.PI / 6;
  const pier2 = add(pierGeo, pierMat, 5, 0, 0);
  pier2.rotation.y = Math.PI / 6;

  // Curved inrun chute (concrete + steel)
  const rampPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-10, 10, 0),
    new THREE.Vector3(-5, 8, 0),
    new THREE.Vector3(0, 5, 0),
    new THREE.Vector3(5, 3, 0),
    new THREE.Vector3(10, 2, 0)
  ]);
  const rampGeo = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-1, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 0.5), new THREE.Vector2(-1, 0.5)]), { steps: 20, curveSegments: 12, depth: 0.1, bevelEnabled: false });
  const ramp = new THREE.Mesh(rampGeo, new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.6 }));
  ramp.position.y = 0.25;
  ramp.rotation.x = -Math.PI / 2;
  ramp.userData.floating = true;
  scene.add(ramp);

  // Windshields (polycarbonate)
  const shieldMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.5, roughness: 0.2 });
  const shieldGeo = new THREE.PlaneGeometry(0.5, 1);
  for (let i = 0; i < 20; i++) {
    const shield = add(shieldGeo, shieldMat, -10 + i * 1, 0.5, 0.5, ramp);
    shield.rotation.y = -Math.PI / 2;
    shield.position.x = rampPath.getPoint(i / 20).x;
    shield.position.z = rampPath.getPoint(i / 20).z;
  }

  // Start cabin (glazed)
  const cabin = new THREE.Group();
  const cabinGeo = new THREE.BoxGeometry(4, 3, 4);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4 });
  add(cabinGeo, cabinMat, 0, 10, 0, cabin);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.8, 3.8), new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.7 }));
  glass.position.set(0, 1.4, 0);
  cabin.add(glass);
  const signal = add(new THREE.BoxGeometry(4, 0.2, 0.2), new THREE.MeshStandardMaterial({ color: 0xff0000 }), 0, 12, 0, cabin);
  cabin.userData.floating = true;
  scene.add(cabin);

  // Judges' tower (timber + glass)
  const judges = new THREE.Group();
  const towerBase = add(new THREE.BoxGeometry(3, 1, 3), new THREE.MeshStandardMaterial({ color: 0x8b4513 }), 12, 0, 0, judges);
  const tower = add(new THREE.BoxGeometry(2, 5, 2), new THREE.MeshStandardMaterial({ color: 0x8b4513 }), 12, 1, 0, judges);
  const towerGlass = add(new THREE.BoxGeometry(1.8, 4.8, 1.8), new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.7 }), 12, 1.4, 0, judges);
  judges.userData.floating = true;
  scene.add(judges);

  // Landing apron (striped)
  const apron = add(new THREE.PlaneGeometry(20, 5), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.8 }), 0, 0, 10);
  apron.rotation.x = -Math.PI / 2;
  apron.userData.isGround = true;
  for (let i = 0; i < 10; i++) {
    const stripe = add(new THREE.PlaneGeometry(1, 0.5), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xff0000 : 0x0000ff }), i * 2 - 10, 0, 10, apron);
    stripe.rotation.x = -Math.PI / 2;
  }

  // Floodlight stanchions
  for (let i = 0; i < 4; i++) {
    const stanchion = add(new THREE.CylinderGeometry(0.1, 0.1, 3), new THREE.MeshStandardMaterial({ color: 0x333333 }), -10 + i * 5, 0, 10);
    stanchion.userData.isGround = true;
  }

  // UI
  let isNight = true;
  ui.addToggle('Night Stadium Floods', isNight, () => {
    isNight = !isNight;
    if (isNight) {
      key.intensity = 0.5;
      key.color.set(0xffffff);
      floodlights.forEach(l => { l.intensity = 1.5; l.color.set(0xffffaa); });
    } else {
      key.intensity = 1.2;
      key.color.set(0xffffff);
      floodlights.forEach(l => { l.intensity = 0; });
    }
  });

  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (pitch) => {
    const angle = pitch * Math.PI / 180;
    ramp.rotation.x = -angle;
    cabin.position.y = 10 + 5 * Math.sin(angle);
    signal.position.y = cabin.position.y + 2;
  });

  ui.addButton('Start Gate / Hero View', () => {
    if (camera.position.y > 5) {
      camera.position.set(0, 15, 20);
      controls.target.set(0, 5, 0);
    } else {
      camera.position.set(-10, 12, 0);
      controls.target.set(-10, 10, 0);
    }
  });
}