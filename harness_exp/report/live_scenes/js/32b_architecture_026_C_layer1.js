export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background & Ground
  scene.background = new THREE.Color(0x0d2c5b); // Cobalt alpine twilight
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(10, 20, 10);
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

  // Foundation Terrace (snowy granite)
  const terrace = new THREE.Mesh(
    new THREE.BoxGeometry(20, 0.5, 10),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9, metalness: 0.1 })
  );
  terrace.position.set(0, 0.25, 0);
  mainStructure.add(terrace);

  // Twin Angled Concrete Support Piers
  const pier1 = new THREE.Mesh(
    new THREE.BoxGeometry(1, 8, 1),
    new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.7, metalness: 0.3 })
  );
  pier1.position.set(-5, 4, -2);
  pier1.rotation.y = -Math.PI / 6;
  mainStructure.add(pier1);

  const pier2 = new THREE.Mesh(
    new THREE.BoxGeometry(1, 8, 1),
    new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.7, metalness: 0.3 })
  );
  pier2.position.set(5, 4, -2);
  pier2.rotation.y = Math.PI / 6;
  mainStructure.add(pier2);

  // Curved Inrun Chute (simplified as a curved tube)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-10, 10, 0),
    new THREE.Vector3(-5, 8, -2),
    new THREE.Vector3(0, 5, -4),
    new THREE.Vector3(5, 3, -2),
    new THREE.Vector3(10, 2, 0)
  ]);
  const tube = new THREE.TubeGeometry(curve, 64, 0.8, 8, false);
  const chute = new THREE.Mesh(tube, new THREE.MeshStandardMaterial({ color: 0x777777, roughness: 0.6, metalness: 0.4 }));
  mainStructure.add(chute);

  // Start Gate Cabin (simplified cube)
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(3, 3, 3),
    new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.3, metalness: 0.5 })
  );
  cabin.position.set(-10, 10, 0);
  mainStructure.add(cabin);

  // Judges' Scoring Tower Plinth
  const judgesPlinth = new THREE.Mesh(
    new THREE.BoxGeometry(3, 0.5, 3),
    new THREE.MeshStandardMaterial({ color: 0x8b4513, roughness: 0.8, metalness: 0.2 })
  );
  judgesPlinth.position.set(12, 0.25, -1);
  mainStructure.add(judgesPlinth);

  // Lower Landing Apron
  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 5),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.1 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(10, 0.25, -2);
  mainStructure.add(apron);

  // Camera & Controls Setup
  camera.position.set(15, 15, 15);
  controls.target.set(0, 5, -2);
  controls.update();
}