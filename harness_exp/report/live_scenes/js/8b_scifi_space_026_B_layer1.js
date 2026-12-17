export function buildLayer1(THREE, scene, camera, renderer, controls, ui, registry) {
  scene.background = new THREE.Color(0x001a33);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10000, 10000),
    new THREE.MeshStandardMaterial({ color: 0x001a33, metalness: 0.1, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const hemiLight = new THREE.HemisphereLight(0x404040, 0x909090, 0.6);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(5, 5, 5);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 0.5; dirLight.shadow.camera.far = 1000;
  dirLight.shadow.camera.updateProjectionMatrix();
  scene.add(dirLight);

  const base = new THREE.Group();
  base.position.y = 0;
  base.userData.isBase = true;
  registry.base = base;

  const octBase = new THREE.Mesh(
    new THREE.OctahedronGeometry(20, 2),
    new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.3, roughness: 0.7 })
  );
  octBase.position.y = 0;
  octBase.rotation.x = -Math.PI / 2;
  octBase.scale.set(1.2, 1.2, 1.2);
  base.add(octBase);

  const clampPylons = new THREE.Group();
  clampPylons.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const pylon = new THREE.Group();
    pylon.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    pylon.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    pylon.rotation.x = -Math.PI / 2;
    const arch = new THREE.Mesh(
      new THREE.CylinderGeometry(10, 10, 30, 16),
      new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.8, roughness: 0.2 })
    );
    arch.rotation.x = -Math.PI / 2;
    arch.position.y = 15;
    pylon.add(arch);
    clampPylons.add(pylon);
  }
  base.add(clampPylons);

  const tether = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 100, 16),
    new THREE.MeshStandardMaterial({ color: 0x00e6ff, transparent: true, opacity: 0.8, metalness: 0.9, roughness: 0.1 })
  );
  tether.position.y = 50;
  tether.rotation.x = -Math.PI / 2;
  base.add(tether);

  const climber = new THREE.Group();
  climber.position.y = 30;
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(4, 2, 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.9, roughness: 0.1 })
  );
  box.position.y = 1;
  climber.add(box);

  const wings = new THREE.Group();
  wings.position.y = 1;
  for (let i = 0; i < 2; i++) {
    const wing = new THREE.Mesh(
      new THREE.CircleGeometry(2, 16),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.7 })
    );
    wing.rotation.z = i * Math.PI;
    wing.position.x = i * 2;
    wings.add(wing);
  }
  climber.add(wings);
  base.add(climber);

  const lasers = new THREE.Group();
  lasers.position.y = 0;
  for (let i = 0; i < 4; i++) {
    const laser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.5, 5, 8),
      new THREE.MeshStandardMaterial({ color: 0x00ff00, transparent: true, opacity: 0.7 })
    );
    laser.position.set(
      20 * Math.cos(i * Math.PI / 2),
      0,
      20 * Math.sin(i * Math.PI / 2)
    );
    laser.rotation.z = -Math.PI / 2 + i * Math.PI / 2;
    laser.rotation.x = -Math.PI / 2;
    lasers.add(laser);
  }
  base.add(lasers);

  camera.position.set(0, 100, 0);
  controls.target.set(0, 0, 0);
  registry.ground = ground;
  registry.mainStructure = base;
  registry.lights = { hemiLight, dirLight };
  registry.lasers = lasers;
  registry.climber = climber;
  registry.tether = tether;
  registry.clampPylons = clampPylons;

  return { update(dt, elapsed) {} };
}