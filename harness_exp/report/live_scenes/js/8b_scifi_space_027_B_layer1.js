export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a1a2e);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 10;
  registry.mainStructure = mainStructure;

  const bunker = new THREE.Group();
  bunker.position.y = 0;
  const octaGeo = new THREE.OctahedronGeometry(15, 2);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.2, roughness: 0.9 });
  const bunkerMesh = new THREE.Mesh(octaGeo, concreteMat);
  bunkerMesh.rotation.x = -Math.PI / 2;
  bunkerMesh.position.y = 0;
  bunker.add(bunkerMesh);

  // Recessed vents (simplified)
  const ventGeo = new THREE.CylinderGeometry(0.5, 0.5, 2, 8);
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.3, roughness: 0.7 });
  for (let i = 0; i < 8; i++) {
    const vent = new THREE.Mesh(ventGeo, ventMat);
    vent.position.set(0, 0, 0);
    vent.rotation.y = i * Math.PI / 4;
    vent.position.x = Math.cos(i * Math.PI / 4) * 10;
    vent.position.z = Math.sin(i * Math.PI / 4) * 10;
    bunker.add(vent);
  }

  // Perimeter catwalk rail (simplified)
  const railGeo = new THREE.BoxGeometry(0.2, 0.2, 10);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.8, roughness: 0.3 });
  for (let i = 0; i < 8; i++) {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0, 0);
    rail.rotation.y = i * Math.PI / 4;
    rail.position.x = Math.cos(i * Math.PI / 4) * 12;
    rail.position.z = Math.sin(i * Math.PI / 4) * 12;
    bunker.add(rail);
  }

  mainStructure.add(bunker);
  scene.add(mainStructure);

  // Lights
  const hemiLight = new THREE.HemisphereLight(0x444444, 0x111111, 0.5);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(10, 10, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);

  registry.lights = { hemiLight, dirLight };

  // Camera setup
  camera.position.set(0, 20, 30);
  controls.target.set(0, 5, 0);
  registry.camera = camera;

  // Register all major groups
  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.bunker = bunker;
}