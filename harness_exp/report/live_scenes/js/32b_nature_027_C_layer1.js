export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  // Background
  scene.background = new THREE.Color(0x3d2c2c);

  // Ground slab (red-ochre savanna earth pad)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xc86b4c, roughness: 0.8, metalness: 0.1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);
  registry.ground = ground;

  // Lighting
  const ambientLight = new THREE.HemisphereLight(0x8a5a3c, 0x3d2c2c, 0.8);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xffaa55, 1.5);
  sunLight.position.set(10, 20, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 100;
  scene.add(sunLight);
  registry.lights = { ambient: ambientLight, sun: sunLight };

  // Main structure skeleton: baobab + kopje
  const mainStructure = new THREE.Group();
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  // Kopje rock outcrop (stacked granite boulders)
  const kopje = new THREE.Group();
  mainStructure.add(kopje);
  registry.kopje = kopje;

  // Base kopje boulder (largest, flat-topped)
  const baseBoulder = new THREE.Mesh(
    new THREE.SphereGeometry(4, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8b7d70, roughness: 0.9, metalness: 0.1 })
  );
  baseBoulder.position.set(0, 0, 0);
  baseBoulder.scale.set(1.2, 0.8, 1.2);
  baseBoulder.rotation.x = -0.2;
  kopje.add(baseBoulder);

  // Middle kopje boulder (smaller, centered on base)
  const midBoulder = new THREE.Mesh(
    new THREE.SphereGeometry(3, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8b7d70, roughness: 0.9, metalness: 0.1 })
  );
  midBoulder.position.set(0, 2, 0);
  midBoulder.scale.set(1, 0.9, 1);
  kopje.add(midBoulder);

  // Top kopje boulder (smallest, centered on middle)
  const topBoulder = new THREE.Mesh(
    new THREE.SphereGeometry(2.5, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x8b7d70, roughness: 0.9, metalness: 0.1 })
  );
  topBoulder.position.set(0, 4, 0);
  topBoulder.scale.set(0.9, 0.8, 0.9);
  kopje.add(topBoulder);

  // Baobab trunk (bottle-shaped, silver-bark)
  const baobabTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(3, 1.5, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.7, metalness: 0.2 })
  );
  baobabTrunk.position.set(0, 5, 0); // Rooted on top kopje
  baobabTrunk.rotation.x = -Math.PI / 2;
  mainStructure.add(baobabTrunk);
  registry.baobabTrunk = baobabTrunk;

  // Baobab crown base (flared root-like buttresses)
  const crownBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 3, 0.5, 16),
    new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.7, metalness: 0.2 })
  );
  crownBase.position.set(0, 10, 0);
  crownBase.rotation.x = -Math.PI / 2;
  baobabTrunk.add(crownBase);
  registry.baobabCrownBase = crownBase;

  // Waterhole (oval recess in ground using PlaneGeometry with custom shape)
  const waterholeGeometry = new THREE.PlaneGeometry(6, 4, 32, 32);
  const waterhole = new THREE.Mesh(
    waterholeGeometry,
    new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.3, metalness: 0.1 })
  );
  waterhole.rotation.x = -Math.PI / 2;
  waterhole.position.set(-5, 0, 0);
  scene.add(waterhole);
  registry.waterhole = waterhole;

  // Camera setup (3/4 view)
  camera.position.set(15, 10, 15);
  controls.target.set(0, 5, 0);
  controls.update();
}