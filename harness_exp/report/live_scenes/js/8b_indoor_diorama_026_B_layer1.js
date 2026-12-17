export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a1a1a);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  scene.add(mainStructure);

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(10, 3, 2),
    new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.3, roughness: 0.6 })
  );
  wall.position.y = 0;
  mainStructure.add(wall);

  const vanity = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.8, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.2 })
  );
  vanity.position.set(0, 0.4, 0);
  mainStructure.add(vanity);

  const chairBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.1 })
  );
  chairBase.position.set(0, 0, 0);
  mainStructure.add(chairBase);

  const lights = new THREE.Group();
  const hemiLight = new THREE.HemisphereLight(0x444444, 0x111111, 0.5);
  scene.add(hemiLight);
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);
  lights.add(hemiLight);
  lights.add(dirLight);
  registry.lights = lights;

  camera.position.set(0, 2.5, 5);
  controls.target.set(0, 0.5, 0);
  registry.ground = ground;
  registry.mainStructure = mainStructure;
  registry.chairBase = chairBase;
  registry.vanity = vanity;
  registry.wall = wall;
  registry.lights = lights;

  return { update(dt, elapsed) {} };
}