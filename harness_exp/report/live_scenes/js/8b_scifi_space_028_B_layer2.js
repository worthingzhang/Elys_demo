export function buildLayer2(THREE, scene, camera, renderer, controls, ui, registry) {
  // Thruster cradle frame (triangulated steel support)
  const cradle = new THREE.Group();
  cradle.position.y = 0;
  cradle.userData.isGround = true;
  const cradleGeo = new THREE.CylinderGeometry(1.5, 1.5, 4, 12);
  const cradleMat = new THREE.MeshStandardMaterial({ color: 0xffaa00, roughness: 0.7, metalness: 0.6 });
  const cradleMesh = new THREE.Mesh(cradleGeo, cradleMat);
  cradleMesh.rotation.x = -Math.PI / 2;
  cradle.add(cradleMesh);
  registry.cradle = cradle;

  // Ion thruster engine (cylindrical titanium-copper gridded)
  const thruster = new THREE.Group();
  thruster.position.y = 0;
  thruster.position.z = 0;
  const thrusterGeo = new THREE.CylinderGeometry(1, 1.2, 3, 16);
  const thrusterMat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.8, metalness: 0.7 });
  const thrusterMesh = new THREE.Mesh(thrusterGeo, thrusterMat);
  thrusterMesh.rotation.x = -Math.PI / 2;
  thruster.add(thrusterMesh);
  registry.thruster = thruster;

  // Accelerator grid (concentric rings, molybdenum perforated)
  const grid = new THREE.Group();
  grid.position.y = 0;
  grid.position.z = 0;
  const ringGeo = new THREE.RingGeometry(0.8, 1.1, 16);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.9, metalness: 0.8 });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  grid.add(ringMesh);
  registry.grid = grid;

  // Plasma plume (translucent electric-blue cone)
  const plume = new THREE.Group();
  plume.position.y = 0;
  plume.position.z = 0;
  const plumeGeo = new THREE.ConeGeometry(1.5, 3, 16);
  const plumeMat = new THREE.MeshBasicMaterial({ color: 0x0066ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.rotation.x = -Math.PI / 2;
  plume.add(plumeMesh);
  registry.plume = plume;

  // Blast deflector (curved louvered steel wall)
  const deflector = new THREE.Group();
  deflector.position.y = 0;
  deflector.position.z = 0;
  const deflectorGeo = new THREE.CylinderGeometry(2.5, 2.5, 4, 32);
  deflectorGeo.rotateX(Math.PI / 2);
  const deflectorMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.6 });
  const deflectorMesh = new THREE.Mesh(deflectorGeo, deflectorMat);
  deflector.add(deflectorMesh);
  registry.deflector = deflector;

  // Xenon feed cylinders (silver upright)
  const cylinder = new THREE.Group();
  cylinder.position.y = 0;
  cylinder.position.z = 0;
  const cylGeo = new THREE.CylinderGeometry(0.3, 0.3, 2, 16);
  const cylMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.8, metalness: 0.7 });
  const cylMesh = new THREE.Mesh(cylGeo, cylMat);
  cylMesh.rotation.x = -Math.PI / 2;
  cylinder.add(cylMesh);
  registry.cylinder = cylinder;

  // Copper feed lines (braided)
  const lineGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x996600, roughness: 0.7, metalness: 0.8 });
  const lineMesh = new THREE.Mesh(lineGeo, lineMat);
  lineMesh.rotation.x = -Math.PI / 2;
  registry.line = lineMesh;

  // UI Controls
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (val) => {
    plume.scale.set(val / 100 * 2, val / 100 * 2, val / 100 * 2);
    plumeMesh.material.opacity = val / 100 * 0.8 + 0.2;
  });
  ui.addToggle('Test Cell Overhead Lights', false, (val) => {
    if (val) {
      scene.add(new THREE.DirectionalLight(0xffffff, 1).position.set(10, 10, 10));
    } else {
      scene.remove(scene.children.find(c => c.type === 'DirectionalLight'));
    }
  });
  ui.addToggle('Grid Thermal Glow', true, (val) => {
    grid.traverse((o) => {
      if (o.isMesh) o.material.emissive.set(val ? 0x00ff66 : 0x000000);
      o.material.emissiveIntensity = val ? 0.5 : 0;
    });
  });

  // Spatial Assembly
  cradle.position.set(0, 0, 0);
  registry.mainStructure.add(cradle);
  thruster.position.set(0, 0, 0);
  cradle.add(thruster);
  grid.position.set(0, 0, 0);
  thruster.add(grid);
  plume.position.set(0, 0, 0);
  grid.add(plume);
  deflector.position.set(0, 0, 0);
  registry.mainStructure.add(deflector);
  cylinder.position.set(3, 0, 0);
  registry.mainStructure.add(cylinder);
  lineMesh.position.set(3, 0, 0);
  registry.mainStructure.add(lineMesh);
  camera.position.set(0, 5, 15);
  controls.target.set(0, 0, 0);
}