export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x1a1a2e);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8, roughness: 0.2 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  scene.add(mainStructure);
  registry.mainStructure = mainStructure;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(4, 0.5, 2),
    new THREE.MeshStandardMaterial({ color: 0x2c2c3c, metalness: 0.9, roughness: 0.1 })
  );
  plinth.position.y = 0;
  mainStructure.add(plinth);
  registry.plinth = plinth;

  const cradle = new THREE.Mesh(
    new THREE.BoxGeometry(2, 1.5, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x8888a0, metalness: 0.8, roughness: 0.1 })
  );
  cradle.position.y = 0;
  mainStructure.add(cradle);
  registry.cradle = cradle;

  const lights = new THREE.Group();
  const hemi = new THREE.HemisphereLight(0x444466, 0x222244, 1);
  lights.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1);
  dir.position.set(5, 5, 5);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  lights.add(dir);
  scene.add(lights);
  registry.lights = lights;

  camera.position.set(0, 2.5, 5);
  controls.target.set(0, 0.5, 0);
  registry.camera = camera;

  return { update: () => {} };
}