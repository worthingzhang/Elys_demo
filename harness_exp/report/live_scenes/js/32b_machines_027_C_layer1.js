export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & ground
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.2 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 10, 7);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5;
  dirLight.shadow.camera.far = 50;
  scene.add(dirLight);
  registry.lights = { ambient: ambientLight, directional: dirLight };

  // Main structure: machined aluminum cradle on steel plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(6, 0.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6, metalness: 0.8 })
  );
  plinth.position.y = 0.25;
  scene.add(plinth);
  registry.plinth = plinth;

  const cradle = new THREE.Group();
  cradle.position.set(0, 0.5, 0); // sits on plinth
  const cradleBody = new THREE.Mesh(
    new THREE.BoxGeometry(5, 2, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 })
  );
  cradle.add(cradleBody);
  scene.add(cradle);
  registry.cradle = cradle;

  // Camshaft support structure (5 bearing saddles)
  const camshaftSupport = new THREE.Group();
  camshaftSupport.position.set(0, 1.5, 0); // above cradle
  for (let i = 0; i < 5; i++) {
    const saddle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16),
      new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3, metalness: 0.7 })
    );
    saddle.position.x = i * 1.2 - 2.4; // spread along X
    saddle.position.y = 0.15;
    camshaftSupport.add(saddle);
  }
  scene.add(camshaftSupport);
  registry.camshaftSupport = camshaftSupport;

  // Camera setup
  camera.position.set(4, 3, 4);
  controls.target.set(0, 1, 0);
  controls.update();

  // Register main structure group
  registry.mainStructure = new THREE.Group();
  registry.mainStructure.add(registry.plinth, registry.cradle, registry.camshaftSupport);
  scene.add(registry.mainStructure);
}