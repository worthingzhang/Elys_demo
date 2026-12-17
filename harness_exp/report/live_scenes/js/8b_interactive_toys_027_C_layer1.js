export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0xf0f0f0);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.1, roughness: 0.4 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  const boxSize = 1.2;
  const box = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xff6666, metalness: 0.1, roughness: 0.2 });
  const boxMesh = new THREE.Mesh(box, boxMat);
  boxMesh.position.y = 0;
  mainStructure.add(boxMesh);

  const lid = new THREE.BoxGeometry(boxSize - 0.05, boxSize - 0.05, 0.05);
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.3, roughness: 0.1 });
  const lidMesh = new THREE.Mesh(lid, lidMat);
  lidMesh.position.y = 0.025;
  lidMesh.position.z = 0.025;
  mainStructure.add(lidMesh);

  const crank = new THREE.CylinderGeometry(0.03, 0.03, 0.15, 8);
  const crankMat = new THREE.MeshStandardMaterial({ color: 0xc0a060, metalness: 0.8, roughness: 0.1 });
  const crankMesh = new THREE.Mesh(crank, crankMat);
  crankMesh.position.set(boxSize / 2 + 0.02, 0, 0.02);
  mainStructure.add(crankMesh);

  const spring = new THREE.CylinderGeometry(0.01, 0.01, 0.3, 8);
  const springMat = new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.9, roughness: 0.05 });
  const springMesh = new THREE.Mesh(spring, springMat);
  springMesh.position.y = 0.15;
  mainStructure.add(springMesh);

  const jester = new THREE.SphereGeometry(0.1, 16, 16);
  const jesterMat = new THREE.MeshStandardMaterial({ color: 0xff6600, metalness: 0.2, roughness: 0.3 });
  const jesterMesh = new THREE.Mesh(jester, jesterMat);
  jesterMesh.position.y = 0.3;
  mainStructure.add(jesterMesh);

  scene.add(mainStructure);

  const light1 = new THREE.HemisphereLight(0xffbb00, 0x444444, 1);
  scene.add(light1);

  const light2 = new THREE.DirectionalLight(0xffffff, 1);
  light2.position.set(5, 5, 5);
  light2.castShadow = true;
  light2.shadow.mapSize.set(1024, 1024);
  scene.add(light2);

  registry.ground = ground;
  registry.lights = { light1, light2 };
  registry.mainStructure = mainStructure;

  camera.position.set(2, 1.5, 3);
  controls.target.set(0, 0.5, 0);
}