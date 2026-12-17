export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a3a6a); // Cobalt sky
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshStandardMaterial({ color: 0x87CEEB, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const hemiLight = new THREE.HemisphereLight(0x87CEEB, 0x2c3e50, 0.6);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5; dirLight.shadow.camera.far = 50;
  dirLight.shadow.camera.left = -20; dirLight.shadow.camera.right = 20;
  dirLight.shadow.camera.top = 20; dirLight.shadow.camera.bottom = -20;
  scene.add(dirLight);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;

  // Twin angled concrete piers
  const pierGeo = new THREE.CylinderGeometry(2, 2, 10, 8);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.3, roughness: 0.7 });
  const leftPier = new THREE.Mesh(pierGeo, pierMat);
  leftPier.position.set(-15, 0, 0);
  leftPier.rotation.y = -Math.PI / 6;
  const rightPier = new THREE.Mesh(pierGeo, pierMat);
  rightPier.position.set(15, 0, 0);
  rightPier.rotation.y = Math.PI / 6;
  mainStructure.add(leftPier);
  mainStructure.add(rightPier);

  // Foundation terrace (granite slab)
  const terraceGeo = new THREE.PlaneGeometry(30, 30);
  const terraceMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.2, roughness: 0.9 });
  const terrace = new THREE.Mesh(terraceGeo, terraceMat);
  terrace.position.set(0, 0, 0);
  terrace.rotation.x = -Math.PI / 2;
  terrace.userData.isGround = true;
  mainStructure.add(terrace);

  // Upper start cabin base (simplified)
  const cabinBaseGeo = new THREE.BoxGeometry(8, 4, 12);
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.4, roughness: 0.6 });
  const cabinBase = new THREE.Mesh(cabinBaseGeo, cabinMat);
  cabinBase.position.set(0, 10, 0);
  mainStructure.add(cabinBase);

  // Takeoff table (upturned ramp base)
  const takeoffGeo = new THREE.BoxGeometry(10, 2, 10);
  const takeoffMat = new THREE.MeshStandardMaterial({ color: 0x8B4513, metalness: 0.5, roughness: 0.7 });
  const takeoff = new THREE.Mesh(takeoffGeo, takeoffMat);
  takeoff.position.set(0, 2, 0);
  mainStructure.add(takeoff);

  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.lights = { hemiLight, dirLight };

  camera.position.set(0, 15, 25);
  controls.target.set(0, 0, 0);
  registry.camera = camera;

  ui.addToggle('Night Stadium Floods', true, () => {
    dirLight.color.set(0xffa500);
    dirLight.intensity = 2;
  });

  ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, (val) => {
    mainStructure.position.y = val * 0.05;
    leftPier.rotation.y = -Math.PI / 6 + (val - 32) * 0.01;
    rightPier.rotation.y = Math.PI / 6 - (val - 32) * 0.01;
  });

  ui.addButton('Start Gate / Hero View', () => {
    camera.position.set(0, 15, 25);
    controls.target.set(0, 0, 0);
  });

  scene.add(mainStructure);
}