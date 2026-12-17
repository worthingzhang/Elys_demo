export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.2, roughness: 0.4 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  registry.mainStructure = mainStructure;

  const railLength = 12;
  const railHeight = 0.2;
  const railDepth = 0.1;
  const rail = new THREE.BoxGeometry(railLength, railHeight, railDepth);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.8, roughness: 0.1 });
  const railMesh = new THREE.Mesh(rail, railMat);
  railMesh.position.y = 0.1;
  railMesh.position.z = railLength / 2;
  mainStructure.add(railMesh);

  const leftPost = new THREE.CylinderGeometry(0.1, 0.1, 2, 8);
  const rightPost = new THREE.CylinderGeometry(0.1, 0.1, 2, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.9, roughness: 0.1 });
  const leftPostMesh = new THREE.Mesh(leftPost, postMat);
  leftPostMesh.position.set(-railLength / 2, 0, 0);
  const rightPostMesh = new THREE.Mesh(rightPost, postMat);
  rightPostMesh.position.set(railLength / 2, 0, 0);
  mainStructure.add(leftPostMesh);
  mainStructure.add(rightPostMesh);

  const guideRod = new THREE.CylinderGeometry(0.01, 0.01, railLength, 8);
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.9, roughness: 0.05 });
  const rod = new THREE.Mesh(guideRod, rodMat);
  rod.position.y = 0.1;
  rod.position.z = 0;
  mainStructure.add(rod);

  const lights = new THREE.Group();
  registry.lights = lights;
  const ambient = new THREE.HemisphereLight(0x444444, 0x111111, 1);
  lights.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0001;
  lights.add(dirLight);
  scene.add(lights);

  camera.position.set(0, 2, 8);
  controls.target.set(0, 0.1, 0);
  registry.camera = camera;

  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.lights = lights;
}