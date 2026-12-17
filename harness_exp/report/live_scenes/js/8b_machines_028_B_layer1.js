export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x87CEEB); // Sky blue dusk
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x8B7355, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  // Chassis base (crimson)
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(4, 1.5, 2.5),
    new THREE.MeshStandardMaterial({ color: 0xDC143C, metalness: 0.3, roughness: 0.4 })
  );
  chassis.position.y = 0;
  mainStructure.add(chassis);

  // Outrigger jacks (yellow steel)
  const outrigger = (i) => {
    const jack = new THREE.Group();
    jack.position.set(i * 2 - 2, 0, 0);
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 1.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0xFFD700, metalness: 0.8, roughness: 0.2 })
    );
    beam.position.y = 0.75;
    jack.add(beam);
    const footpad = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.MeshStandardMaterial({ color: 0xFFD700, metalness: 0.8, roughness: 0.2 })
    );
    footpad.rotation.x = -Math.PI / 2;
    footpad.position.y = 0;
    jack.add(footpad);
    return jack;
  };
  [0, 1, 2, 3].forEach(i => mainStructure.add(outrigger(i)));

  // Turntable pedestal (chrome)
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.5, 1.2),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  pedestal.position.set(0, 0, 0);
  mainStructure.add(pedestal);

  // Ladder base (silver steel)
  const ladderBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 2),
    new THREE.MeshStandardMaterial({ color: 0xC0C0C0, metalness: 0.9, roughness: 0.1 })
  );
  ladderBase.position.set(0, 0, 0);
  mainStructure.add(ladderBase);

  // Lights
  const ambient = new THREE.HemisphereLight(0x404040, 0x808080, 1);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xFFFFFF, 1);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);
  registry.lights = { ambient, dirLight };

  // Camera & controls
  camera.position.set(0, 3, 8);
  controls.target.set(0, 0, 0);
  registry.camera = camera;

  // Register all major groups
  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.lights = { ambient, dirLight };
}