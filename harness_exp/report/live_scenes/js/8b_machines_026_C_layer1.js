export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x4a6f9a); // steel-blue twilight sky
  const ground = new THREE.PlaneGeometry(100, 100);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x2c3e50, metalness: 0.1, roughness: 0.8 });
  const groundMesh = new THREE.Mesh(ground, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  groundMesh.userData.isGround = true;
  scene.add(groundMesh);

  const hemiLight = new THREE.HemisphereLight(0x888888, 0x444444, 0.5);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5; dirLight.shadow.camera.far = 50;
  dirLight.shadow.camera.left = -20; dirLight.shadow.camera.right = 20;
  dirLight.shadow.camera.top = 20; dirLight.shadow.camera.bottom = -20;
  scene.add(dirLight);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;

  // Left pier (ashlar stone)
  const pierGeo = new THREE.BoxGeometry(4, 12, 8);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, metalness: 0.1, roughness: 0.9 });
  const leftPier = new THREE.Mesh(pierGeo, pierMat);
  leftPier.position.set(-10, 0, 0);
  mainStructure.add(leftPier);

  // Right pier (mirror)
  const rightPier = leftPier.clone();
  rightPier.position.set(10, 0, 0);
  mainStructure.add(rightPier);

  // Central channel slab (dark reflective water)
  const channelGeo = new THREE.BoxGeometry(20, 2, 10);
  const channelMat = new THREE.MeshStandardMaterial({ color: 0x001f3f, metalness: 0.9, roughness: 0.1 });
  const channel = new THREE.Mesh(channelGeo, channelMat);
  channel.position.set(0, 0, 0);
  channel.userData.isGround = true;
  mainStructure.add(channel);

  registry.ground = groundMesh;
  registry.mainStructure = mainStructure;
  registry.lights = { hemiLight, dirLight };

  camera.position.set(0, 15, 25);
  controls.target.set(0, 0, 0);
  scene.add(mainStructure);

  return { update: () => {} };
}