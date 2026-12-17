export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Define helper function
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Ground & Piers
  const terrace = add(new THREE.BoxGeometry(20, 1, 10), new THREE.MeshStandardMaterial({ color: 0x888888 }), 0, 0, 0, scene);
  const pierL = add(new THREE.BoxGeometry(2, 10, 2), new THREE.MeshStandardMaterial({ color: 0x888888 }), -10, 0, 0, scene);
  const pierR = add(new THREE.BoxGeometry(2, 10, 2), new THREE.MeshStandardMaterial({ color: 0x888888 }), 10, 0, 0, scene);
  const towerBase = add(new THREE.BoxGeometry(4, 2, 4), new THREE.MeshStandardMaterial({ color: 0x888888 }), 12, 0, 0, scene);

  // Inrun Chute (curved concrete)
  const chuteGeo = new THREE.CylinderGeometry(10, 10, 20, 16);
  const chute = new THREE.Group();
  chute.position.set(0, 0, 0);
  chute.rotation.x = -Math.PI / 2;
  chute.add(new THREE.Mesh(chuteGeo, new THREE.MeshStandardMaterial({ color: 0x888888 })));
  chute.userData.floating = true;
  scene.add(chute);

  // Windshields (polycarbonate)
  const windGeo = new THREE.BoxGeometry(0.2, 10, 10);
  const windL = new THREE.Mesh(windGeo, new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.8 }));
  const windR = new THREE.Mesh(windGeo, new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.8 }));
  windL.position.set(-10.5, 0, 0);
  windR.position.set(10.5, 0, 0);
  chute.add(windL);
  chute.add(windR);

  // Start Cabin (glazed)
  const cabinGeo = new THREE.BoxGeometry(4, 8, 6);
  const cabin = new THREE.Group();
  cabin.position.set(0, 10, 0);
  cabin.add(new THREE.Mesh(cabinGeo, new THREE.MeshStandardMaterial({ color: 0x88ccff, transparent: true, opacity: 0.7 })));
  cabin.userData.floating = true;
  scene.add(cabin);

  // Judges Tower (timber & glass)
  const tower = new THREE.Group();
  tower.position.set(12, 0, 0);
  tower.add(new THREE.Mesh(new THREE.BoxGeometry(4, 6, 4), new THREE.MeshStandardMaterial({ color: 0x88ccff })));
  tower.userData.isGround = true;
  scene.add(tower);

  // Landing Apron
  const apronGeo = new THREE.BoxGeometry(20, 1, 10);
  const apron = new THREE.Group();
  apron.position.set(0, -2, 0);
  apron.add(new THREE.Mesh(apronGeo, new THREE.MeshStandardMaterial({ color: 0x888888 })));
  apron.userData.isGround = true;
  scene.add(apron);

  // Distance Lines
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 20), stripeMat);
  stripe.position.set(0, -1.5, 0);
  stripe.rotation.x = -Math.PI / 2;
  apron.add(stripe);

  // Floodlights
  const light = new THREE.PointLight(0xffcc00, 1, 100);
  light.position.set(15, 5, 0);
  scene.add(light);

  // Sky
  scene.background = new THREE.Color(0x1a3a6a);

  // Hemisphere Light
  const hemi = new THREE.HemisphereLight(0x88ccff, 0x444444, 0.5);
  scene.add(hemi);

  // Key Light
  const key = new THREE.DirectionalLight(0xffcc00, 1);
  key.position.set(0, 10, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  // UI
  ui.addToggle('Night Stadium Floods', true, () => {
    light.color.set(ui.value ? 0xffcc00 : 0x88ccff);
    scene.background = ui.value ? new THREE.Color(0x1a3a6a) : new THREE.Color(0x88ccff);
  });
  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (v) => {
    cabin.position.y = v;
    pierL.position.y = v * 0.5;
    pierR.position.y = v * 0.5;
  });
  ui.addButton('Start Gate / Hero View', () => {
    camera.position.copy(ui.value ? new THREE.Vector3(0, 10, 10) : new THREE.Vector3(0, 5, 0));
    camera.lookAt(0, 0, 0);
  });

  // Camera setup
  camera.position.set(0, 5, 0);
  camera.lookAt(0, 0, 0);
}