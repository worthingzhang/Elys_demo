export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x000000);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  // Electromagnet pedestal base (brushed gunmetal)
  const baseCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.7, roughness: 0.3 })
  );
  baseCyl.rotation.x = -Math.PI / 2;
  mainStructure.add(baseCyl);

  // Upper copper coil ring (wound copper)
  const coilRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 0.4, 16),
    new THREE.MeshStandardMaterial({ color: 0x996633, metalness: 0.9, roughness: 0.1 })
  );
  coilRing.position.y = 0.6;
  mainStructure.add(coilRing);

  // Porcelain dish (matte white)
  const dish = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.8 })
  );
  dish.position.y = 0.6;
  dish.rotation.x = -Math.PI / 2;
  mainStructure.add(dish);

  // Analog gauge dial (front face)
  const gaugeFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.15, 32),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.5, roughness: 0.2 })
  );
  gaugeFace.position.set(0, 0.7, 0);
  gaugeFace.rotation.x = -Math.PI / 2;
  mainStructure.add(gaugeFace);

  // Gauge needle (thin metal)
  const needle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 1, roughness: 0 })
  );
  needle.position.set(0, 0.7, 0);
  needle.rotation.z = Math.PI / 2;
  needle.rotation.x = -Math.PI / 2;
  mainStructure.add(needle);

  // Rim LED ring (recessed cool white)
  const rimLEDs = new THREE.Group();
  rimLEDs.position.y = 0.6;
  for (let i = 0; i < 32; i++) {
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.01, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x888888, emissiveIntensity: 2 })
    );
    led.position.x = Math.cos(i * Math.PI * 2 / 32) * 0.06;
    led.position.z = Math.sin(i * Math.PI * 2 / 32) * 0.06;
    rimLEDs.add(led);
  }
  mainStructure.add(rimLEDs);

  // Lights
  const ambient = new THREE.HemisphereLight(0x666666, 0x333333, 0.5);
  scene.add(ambient);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(0, 2, 3);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.bias = -0.0001;
  scene.add(dirLight);

  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.lights = { ambient, dirLight };

  camera.position.set(0, 1.5, 3);
  controls.target.set(0, 0.6, 0);
}