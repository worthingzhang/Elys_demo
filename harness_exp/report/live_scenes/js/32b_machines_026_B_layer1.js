export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x334455);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0x8899aa, 0x222222, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(10, 10, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main Structure Skeleton
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Twin Masonry Piers (ashlar stone)
  const pierGeo = new THREE.BoxGeometry(3, 12, 3);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7, metalness: 0.1 });
  const pier1 = new THREE.Mesh(pierGeo, pierMat);
  pier1.position.set(-12, 6, 0);
  pier1.castShadow = true;
  mainStructure.add(pier1);

  const pier2 = new THREE.Mesh(pierGeo, pierMat);
  pier2.position.set(12, 6, 0);
  pier2.castShadow = true;
  mainStructure.add(pier2);

  // Approach Roadway Abutments (concrete)
  const abutmentGeo = new THREE.BoxGeometry(10, 1, 10);
  const abutmentMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.8, metalness: 0.1 });
  const abutmentL = new THREE.Mesh(abutmentGeo, abutmentMat);
  abutmentL.position.set(-12, 0.5, 0);
  abutmentL.rotation.x = -Math.PI / 2;
  mainStructure.add(abutmentL);

  const abutmentR = new THREE.Mesh(abutmentGeo, abutmentMat);
  abutmentR.position.set(12, 0.5, 0);
  abutmentR.rotation.x = -Math.PI / 2;
  mainStructure.add(abutmentR);

  // Central Channel Water (dark reflective)
  const waterGeo = new THREE.PlaneGeometry(20, 20, 1, 1);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x001122, roughness: 0.1, metalness: 0.8 });
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, 0, 0);
  mainStructure.add(water);
  registry.water = water;

  // Deck Leaves (steel truss skeleton - placeholder)
  const leafGeo = new THREE.BoxGeometry(10, 2, 3);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, metalness: 0.7 });
  const leafL = new THREE.Mesh(leafGeo, leafMat);
  leafL.position.set(-10, 1, 0);
  leafL.rotation.z = Math.PI / 2;
  leafL.userData.isDeckLeaf = true;
  mainStructure.add(leafL);

  const leafR = new THREE.Mesh(leafGeo, leafMat);
  leafR.position.set(10, 1, 0);
  leafR.rotation.z = -Math.PI / 2;
  leafR.userData.isDeckLeaf = true;
  mainStructure.add(leafR);

  // Counterweight Blocks (concrete)
  const counterGeo = new THREE.BoxGeometry(4, 6, 4);
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.8, metalness: 0.2 });
  const counterL = new THREE.Mesh(counterGeo, counterMat);
  counterL.position.set(-12, 3, 0);
  counterL.rotation.z = Math.PI / 2;
  mainStructure.add(counterL);

  const counterR = new THREE.Mesh(counterGeo, counterMat);
  counterR.position.set(12, 3, 0);
  counterR.rotation.z = -Math.PI / 2;
  mainStructure.add(counterR);

  // Camera & Controls
  camera.position.set(20, 15, 20);
  controls.target.set(0, 6, 0);
}