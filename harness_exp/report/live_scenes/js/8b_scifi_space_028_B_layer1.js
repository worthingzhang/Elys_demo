export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x0a0a0a);
  const ground = new THREE.Group();
  ground.position.y = 0;
  ground.userData.isGround = true;
  const groundGeo = new THREE.PlaneGeometry(50, 50);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2d2d2d, roughness: 0.8, metalness: 0.1 });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  ground.add(groundMesh);
  scene.add(ground);
  registry.ground = ground;

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  // Concrete test pad with ribbed texture
  const padGeo = new THREE.BoxGeometry(20, 0.5, 20);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9, metalness: 0.05 });
  const pad = new THREE.Mesh(padGeo, padMat);
  pad.position.y = 0;
  pad.rotation.x = -Math.PI / 2;
  mainStructure.add(pad);

  // Ribbed concrete floor detail
  const ribGeo = new THREE.PlaneGeometry(20, 0.2);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.95, metalness: 0.05 });
  const rib = new THREE.Mesh(ribGeo, ribMat);
  rib.rotation.x = -Math.PI / 2;
  rib.position.z = 0;
  rib.position.y = 0;
  rib.scale.set(1, 1, 10);
  mainStructure.add(rib);

  // Hazard curbs
  const curbGeo = new THREE.BoxGeometry(0.5, 0.1, 10);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, roughness: 0.8, metalness: 0.2 });
  const curbLeft = new THREE.Mesh(curbGeo, curbMat);
  curbLeft.position.set(-10, 0, 0);
  mainStructure.add(curbLeft);
  const curbRight = new THREE.Mesh(curbGeo, curbMat);
  curbRight.position.set(10, 0, 0);
  mainStructure.add(curbRight);

  // Floor cable trays
  const trayGeo = new THREE.BoxGeometry(0.2, 0.05, 10);
  const trayMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.8, metalness: 0.1 });
  const tray1 = new THREE.Mesh(trayGeo, trayMat);
  tray1.position.set(-5, 0, 0);
  mainStructure.add(tray1);
  const tray2 = new THREE.Mesh(trayGeo, trayMat);
  tray2.position.set(5, 0, 0);
  mainStructure.add(tray2);

  // Primary structural frame (triangulated steel cradle)
  const frameGeo = new THREE.CylinderGeometry(2, 2, 4, 8);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7, metalness: 0.6 });
  const frame = new THREE.Mesh(frameGeo, frameMat);
  frame.rotation.x = -Math.PI / 2;
  frame.position.y = 0;
  mainStructure.add(frame);

  // Add structural legs
  const legGeo = new THREE.BoxGeometry(0.5, 2, 0.5);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.8, metalness: 0.5 });
  const leg1 = new THREE.Mesh(legGeo, legMat);
  leg1.position.set(-1.5, 0, 0);
  mainStructure.add(leg1);
  const leg2 = new THREE.Mesh(legGeo, legMat);
  leg2.position.set(1.5, 0, 0);
  mainStructure.add(leg2);

  // Lighting
  const ambient = new THREE.HemisphereLight(0x444444, 0x222222, 0.5);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(10, 10, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);
  registry.lights = { ambient, dirLight };

  // Camera setup
  camera.position.set(0, 5, 15);
  controls.target.set(0, 0, 0);
  registry.camera = camera;

  // Register main structure
  registry.structure = mainStructure;
}