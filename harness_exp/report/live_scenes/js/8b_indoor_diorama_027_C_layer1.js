export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Group();
  ground.userData.isGround = true;
  ground.position.y = 0;
  const groundGeo = new THREE.PlaneGeometry(10, 10);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.1, roughness: 0.4 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  ground.add(groundMesh);
  scene.add(ground);
  registry.ground = ground;

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  const tableBase = new THREE.Group();
  tableBase.position.y = 0;
  const tableTop = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 2.5), new THREE.MeshStandardMaterial({ color: 0x008000, metalness: 0, roughness: 0.1 }));
  tableTop.rotation.x = -Math.PI / 2;
  tableBase.add(tableTop);

  const tableLegs = [];
  for (let i = 0; i < 4; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0x654321 }));
    leg.position.set(0.5 * (i % 2 ? 1 : -1), 0, 0.5 * (i < 2 ? 1 : -1));
    leg.position.y = -0.8;
    tableBase.add(leg);
    tableLegs.push(leg);
  }
  mainStructure.add(tableBase);

  const cueRack = new THREE.Group();
  cueRack.position.y = 0;
  cueRack.position.z = -2.5;
  const rackGeo = new THREE.BoxGeometry(0.3, 1.2, 0.8);
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x654321 });
  const rackMesh = new THREE.Mesh(rackGeo, rackMat);
  rackMesh.position.y = 0.6;
  cueRack.add(rackMesh);
  mainStructure.add(cueRack);

  const lamp = new THREE.Group();
  lamp.position.y = 0.5;
  lamp.position.z = -1.5;
  registry.lights = lamp;
  const lampRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5), new THREE.MeshStandardMaterial({ color: 0x999999 }));
  lampRod.position.y = 0.75;
  lamp.add(lampRod);

  const light1 = new THREE.DirectionalLight(0xffcc00, 1);
  light1.position.set(0, 2, 0);
  light1.castShadow = true;
  light1.shadow.mapSize.set(1024, 1024);
  light1.shadow.bias = -0.0001;
  scene.add(light1);

  const ambient = new THREE.HemisphereLight(0x404040, 0x202020, 0.5);
  scene.add(ambient);

  camera.position.set(0, 1.5, 4);
  controls.target.set(0, 0, 0);
  registry.camera = camera;

  scene.add(mainStructure);
  scene.add(lamp);
  registry.lamp = lamp;

  return { update(dt, elapsed) {} };
}