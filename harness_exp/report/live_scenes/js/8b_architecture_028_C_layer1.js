export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x87CEEB); // Sky blue
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x8B7D6B, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const mainStructure = new THREE.Group();
  mainStructure.position.y = 0;
  registry.mainStructure = mainStructure;

  // Parabolic vault shell
  const vault = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 32),
    new THREE.MeshStandardMaterial({ color: 0x808080, metalness: 0.3, roughness: 0.6 })
  );
  vault.rotation.x = -Math.PI / 2;
  vault.position.y = 0;
  mainStructure.add(vault);

  // 7 arch ribs
  const ribSpacing = 2 * Math.PI / 7;
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 15, 8),
      new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.5, roughness: 0.7 })
    );
    rib.rotation.x = -Math.PI / 2;
    rib.position.set(
      30 * Math.cos(i * ribSpacing),
      0,
      30 * Math.sin(i * ribSpacing)
    );
    rib.position.y = 0;
    mainStructure.add(rib);
  }

  // Front door track
  const track = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 1),
    new THREE.MeshStandardMaterial({ color: 0x8B7D6B, metalness: 0.2, roughness: 0.9 })
  );
  track.rotation.x = -Math.PI / 2;
  track.position.y = 0;
  track.position.z = 0;
  mainStructure.add(track);

  // Operations annex (stub)
  const annex = new THREE.Group();
  annex.position.y = 0;
  annex.position.z = 30;
  registry.operationsAnnex = annex;
  mainStructure.add(annex);

  // Lights
  const ambient = new THREE.HemisphereLight(0x888888, 0x444444, 0.6);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffcc00, 1);
  sun.position.set(10, 10, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  registry.lights = { ambient, sun };

  // Camera setup
  camera.position.set(0, 20, 40);
  controls.target.set(0, 0, 0);
  camera.lookAt(0, 0, 0);

  // Register ground
  registry.ground = ground;

  return { update: () => {} };
}