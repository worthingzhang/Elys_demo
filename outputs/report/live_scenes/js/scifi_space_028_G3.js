export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Initialize renderer encoding to prevent destructure error
  if (!renderer.outputEncoding) renderer.outputEncoding = THREE.sRGBEncoding;

  scene.background = new THREE.Color(0x000000);
  const hemi = new THREE.HemisphereLight(0x333333, 0x111111, 0.2);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0x444444, 0.8);
  dir.position.set(5, 5, 5).normalize();
  dir.castShadow.mapSize.set(1024, 1024);
  scene.add(dir);

  // Floor + curbs + cable trays
  const floorGeo = new THREE.BoxGeometry(20, 0.5, 20);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8, metalness: 0.1 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = 0;
  floor.userData.isGround = true;
  scene.add(floor);

  // Ribbed concrete texture
  const ribGeo = new THREE.CylinderGeometry(10, 10, 0.1, 8);
  ribGeo.rotateX(Math.PI / 2);
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9, metalness: 0.1 });
  const rib = new THREE.Mesh(ribGeo, ribMat);
  rib.position.y = 0;
  rib.rotation.y = Math.PI / 2;
  rib.position.x = -10;
  scene.add(rib);

  // Yellow hazard curbs
  const curbGeo = new THREE.BoxGeometry(0.2, 0.2, 10);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, roughness: 0.7 });
  for (let i = 0; i < 10; i++) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.position.set(i * 1.2, 0.1, 0);
    scene.add(curb);
  }

  // Thrust cradle (triangulated steel frame)
  const cradleGeo = new THREE.CylinderGeometry(2, 2, 1, 16);
  const cradleMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7, metalness: 0.3 });
  const cradle = new THREE.Mesh(cradleGeo, cradleMat);
  cradle.position.y = 0;
  cradle.userData.floating = true;
  scene.add(cradle);

  // Ion thruster (cylindrical titanium-copper gridded)
  const thrusterGeo = new THREE.CylinderGeometry(1, 1.5, 3, 16);
  const thrusterMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.6, metalness: 0.8 });
  const thruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  thruster.position.y = 0;
  thruster.position.z = 0;
  thruster.userData.floating = true;
  cradle.add(thruster);

  // Multi-ring accelerator grid (molybdenum)
  const gridGeo = new THREE.CylinderGeometry(1.1, 1.1, 0.1, 16);
  const gridMat = new THREE.MeshStandardMaterial({ color: 0x999999, roughness: 0.5, metalness: 0.9 });
  const grid = new THREE.Mesh(gridGeo, gridMat);
  grid.position.y = 0;
  grid.position.z = 0;
  grid.rotation.x = Math.PI / 2;
  grid.userData.floating = true;
  thruster.add(grid);

  // Plasma plume (translucent electric-blue)
  const plumeGeo = new THREE.ConeGeometry(0.5, 3, 16);
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0x0066ff, transparent: true, opacity: 0.7, roughness: 0.1, metalness: 0 });
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.position.y = 0;
  plume.position.z = 0;
  plume.rotation.x = Math.PI / 2;
  plume.userData.floating = true;
  thruster.add(plume);

  // Blast deflector (curved slatted steel wall)
  const deflectorGeo = new THREE.CylinderGeometry(2, 2, 3, 16);
  deflectorGeo.rotateX(Math.PI / 2);
  const deflectorMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7, metalness: 0.3 });
  const deflector = new THREE.Mesh(deflectorGeo, deflectorMat);
  deflector.position.y = 0;
  deflector.position.z = 0;
  deflector.userData.floating = true;
  scene.add(deflector);

  // Xenon feed cylinders (silver)
  const cylinderGeo = new THREE.CylinderGeometry(0.3, 0.3, 1.5, 16);
  const cylinderMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.8, metalness: 0.9 });
  const cylinder1 = new THREE.Mesh(cylinderGeo, cylinderMat);
  cylinder1.position.set(3, 0, 0);
  cylinder1.userData.floating = true;
  scene.add(cylinder1);

  const cylinder2 = new THREE.Mesh(cylinderGeo, cylinderMat);
  cylinder2.position.set(3, 0, 1.5);
  cylinder2.userData.floating = true;
  scene.add(cylinder2);

  // Copper feed lines (braided)
  const lineGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.5, 16);
  const lineMat = new THREE.MeshStandardMaterial({ color: 0x996633, roughness: 0.5, metalness: 0.8 });
  const line1 = new THREE.Mesh(lineGeo, lineMat);
  line1.position.set(3, 0, 0.75);
  line1.rotation.x = Math.PI / 2;
  line1.userData.floating = true;
  scene.add(line1);

  // UI controls
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (val) => {
    plume.scale.set(val / 100, val / 100, val / 100);
    plume.material.opacity = val / 100 * 0.7;
    plume.material.color.setHSL(0, 1, 0.5 + (val / 100) * 0.3);
  });

  ui.addToggle('Test Cell Overhead Lights', false, (val) => {
    scene.traverse((o) => {
      if (o.isLight) {
        o.intensity = val ? 1 : 0.2;
      }
    });
  });

  ui.addToggle('Grid Thermal Glow', true, (val) => {
    grid.material.emissive.set(val ? 0xff6600 : 0x000000);
    grid.material.emissiveIntensity = val ? 0.5 : 0;
  });

  // Add ambient occlusion for realism
  scene.environment = new THREE.TextureLoader().load('https://threejs.org/examples/textures/bricks.jpg');
  scene.environment.mapping = THREE.EquirectangularReflectionMapping;
}