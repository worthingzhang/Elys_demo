export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const snow = new THREE.MeshStandardMaterial({ color: 0xdfe8f2, roughness: 0.95, metalness: 0.05 });
  const rock = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.85 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x3a4a5a, roughness: 0.35, metalness: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.35, roughness: 0.15 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.7 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc0392b });
  const blue = new THREE.MeshStandardMaterial({ color: 0x2a5a9e });

  scene.background = new THREE.Color(0x1a3a6a);
  scene.fog = new THREE.Fog(0x1a3a6a, 40, 120);

  const ground = add(new THREE.BoxGeometry(60, 0.6, 60), snow, 0, 0.3, 0, scene);
  ground.userData.isGround = true;

  const piers = new THREE.Group(); scene.add(piers);
  const pierW = 1.4, pierH = 10, pierD = 0.5;
  add(new THREE.BoxGeometry(pierW, pierH, pierD), rock, -14, pierH / 2, 0, piers);
  add(new THREE.BoxGeometry(pierW, pierH, pierD), rock, 14, pierH / 2, 0, piers);
  const saddleY = pierH * 0.6;

  const ramp = new THREE.Group(); scene.add(ramp);
  const chute = add(new THREE.CylinderGeometry(3.2, 3.2, 22, 24), steel, 0, 0, 0, ramp);
  chute.rotation.z = Math.PI / 2;
  add(new THREE.BoxGeometry(2.6, 0.3, 20), steel, 0, 1.6, 0, ramp);
  const windL = add(new THREE.BoxGeometry(0.12, 2.2, 20), glass, -1.6, 1.1, 0, ramp);
  const windR = add(new THREE.BoxGeometry(0.12, 2.2, 20), glass, 1.6, 1.1, 0, ramp);
  const cabin = new THREE.Group(); cabin.position.set(0, 11, 0); ramp.add(cabin);
  add(new THREE.BoxGeometry(4.2, 3.2, 6.2), steel, 0, 0, 0, cabin);
  add(new THREE.BoxGeometry(3.6, 0.15, 5.6), glass, 0, 1.6, 0, cabin);
  add(new THREE.BoxGeometry(3.6, 0.12, 5.6), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb347, emissiveIntensity: 1.2 }), 0, 1.75, 0, cabin);

  const tower = new THREE.Group(); tower.position.set(22, 0, 0); scene.add(tower);
  add(new THREE.BoxGeometry(4.2, 1.6, 4.2), wood, 0, 0.8, 0, tower);
  add(new THREE.BoxGeometry(3.6, 2.2, 3.6), glass, 0, 1.9, 0, tower);
  add(new THREE.BoxGeometry(3.6, 0.12, 3.6), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb347, emissiveIntensity: 1.2 }), 0, 2.6, 0, tower);

  const apron = new THREE.Group(); apron.position.set(0, -1.6, 0); scene.add(apron);
  add(new THREE.BoxGeometry(30, 0.5, 12), snow, 0, 0, 0, apron);
  add(new THREE.BoxGeometry(28, 0.1, 10), red, 0, 0.25, 0, apron);
  add(new THREE.BoxGeometry(26, 0.1, 8), blue, 0, 0.5, 0, apron);
  for (let i = 0; i < 6; i++) {
    const x = -10 + i * 3;
    add(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), steel, x, 0.8, 0, apron);
  }

  const flood = new THREE.PointLight(0xffd9a0, 3, 40);
  flood.position.set(22, 12, 0); scene.add(flood);
  const flood2 = new THREE.PointLight(0xffd9a0, 3, 40);
  flood2.position.set(-22, 12, 0); scene.add(flood2);

  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x4a4a4a, 0.55); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff2d8, 1.4);
  key.position.set(16, 24, 12); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); scene.add(key);

  camera.position.set(32, 20, 36);
  camera.lookAt(0, 8, 0);
  controls.target.set(0, 8, 0); controls.update();

  ui.addToggle('Night Stadium Floods', true, (v) => {
    scene.background = new THREE.Color(v ? 0x1a3a6a : 0xbfe3ff);
    scene.fog.color.copy(scene.background);
    hemi.intensity = v ? 0.15 : 0.55;
    key.color.set(v ? 0xfff2d8 : 0xfff2d8);
    flood.intensity = v ? 3 : 0.05;
    flood2.intensity = v ? 3 : 0.05;
  });
  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (v) => {
    const h = v * Math.PI / 180;
    cabin.position.y = 11 + Math.sin(h) * 11;
    piers.position.y = Math.sin(h) * 11;
    saddleY = pierH * 0.6;
  });
  ui.addButton('Start Gate / Hero View', () => {
    camera.position.set(v1 ? 32 : 10, v1 ? 20 : 6, v1 ? 36 : 14);
    camera.lookAt(v1 ? 0 : 0, v1 ? 8 : 8, v1 ? 0 : 0);
    controls.target.set(v1 ? 0 : 0, v1 ? 8 : 8, v1 ? 0 : 0);
    controls.update();
  });

  return { update() {} };
}