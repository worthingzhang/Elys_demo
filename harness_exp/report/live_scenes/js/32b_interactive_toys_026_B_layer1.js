export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background and ground
  scene.background = new THREE.Color(0xf0f0f0);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.8, metalness: 0.2 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x404040, 1);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 20;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main structure: aluminum rail bench
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.3, metalness: 0.6 })
  );
  rail.position.set(0, 0.1, 0);
  registry.rail = rail;

  // End-anchor stanchion posts (matte black steel)
  const post = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 2, 0.2),
    new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.7, metalness: 0.3 })
  );
  const leftPost = post.clone();
  leftPost.position.set(-3.8, 1, 0);
  const rightPost = post.clone();
  rightPost.position.set(3.8, 1, 0);
  registry.leftPost = leftPost;
  registry.rightPost = rightPost;

  // Central guide rod (polished steel)
  const guideRod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.1, metalness: 0.9 })
  );
  guideRod.position.set(0, 0.5, 0);
  registry.guideRod = guideRod;

  // Main structure group
  const mainStructure = new THREE.Group();
  mainStructure.add(rail, leftPost, rightPost, guideRod);
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Camera setup
  camera.position.set(4, 2, 6);
  controls.target.set(0, 0.5, 0);
}