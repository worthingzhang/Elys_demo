export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // Ground
  const ground = new THREE.PlaneGeometry(20, 20, 10, 10);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8, metalness: 0.2 });
  add(ground, groundMat, 0, 0, 0, scene);
  groundMat.userData.isGround = true;

  // Ribbed concrete floor
  const ribGeo = new THREE.BoxGeometry(0.2, 0.1, 20);
  for (let i = -9; i <= 9; i++) {
    add(ribGeo, groundMat, i * 2, 0, -10, scene);
    add(ribGeo, groundMat, i * 2, 0, 10, scene);
  }

  // Hazard curbs
  const curbGeo = new THREE.BoxGeometry(0.5, 0.2, 0.5);
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.6 });
  for (let i = -9; i <= 9; i++) {
    add(curbGeo, curbMat, i * 2, 0.1, -10.5, scene);
    add(curbGeo, curbMat, i * 2, 0.1, 10.5, scene);
  }

  // Thrust cradle (triangulated steel)
  const cradleGeo = new THREE.CylinderGeometry(2, 2, 1, 16);
  const cradleMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.4, metalness: 0.8 });
  const cradle = new THREE.Group();
  cradle.position.set(0, 0.5, 0);
  scene.add(cradle);
  add(cradleGeo, cradleMat, 0, 0.5, 0, cradle);
  add(new THREE.BoxGeometry(0.5, 0.5, 2), cradleMat, -2, 0.25, 0, cradle);
  add(new THREE.BoxGeometry(0.5, 0.5, 2), cradleMat, 2, 0.25, 0, cradle);

  // Ion thruster (cylindrical, gridded)
  const thrusterGeo = new THREE.CylinderGeometry(1, 1, 3, 16);
  const thrusterMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.3, metalness: 0.9 });
  const thruster = new THREE.Group();
  thruster.position.set(0, 0.5, 0);
  cradle.add(thruster);
  add(thrusterGeo, thrusterMat, 0, 0, 0, thruster);

  // Accelerator grids (multi-ring, perforated)
  const gridGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.1, 32);
  const gridMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.3, metalness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const ring = add(gridGeo, gridMat, 0, 0.5 + i * 0.3, 0, thruster);
    ring.rotation.x = Math.PI / 2;
    ring.userData.gridIndex = i;
  }

  // Plasma plume (translucent blue, cone)
  const plumeGeo = new THREE.ConeGeometry(1.5, 5, 32);
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0x00ffff, transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.2 });
  const plume = add(plumeGeo, plumeMat, 0, 0.5, -3, thruster);
  plume.rotation.x = Math.PI / 2;
  plume.scale.set(1, 1, 0.8);

  // Blast deflector (curved slatted steel)
  const deflectorGeo = new THREE.CylinderGeometry(5, 5, 2, 32);
  const deflectorMat = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.5, metalness: 0.7 });
  const deflector = add(deflectorGeo, deflectorMat, 0, 0, -6, scene);
  deflector.rotation.z = Math.PI / 2;
  deflector.position.y = 0.5;

  // Xenon feed tanks
  const tankGeo = new THREE.CylinderGeometry(0.5, 0.5, 3, 16);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xe0e0e0, roughness: 0.3, metalness: 0.8 });
  add(tankGeo, tankMat, -4, 0.5, -2, scene);
  add(tankGeo, tankMat, -4, 0.5, 2, scene);

  // Copper feed lines
  const pipeGeo = new THREE.CylinderGeometry(0.1, 0.1, 4, 8);
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xb87333, roughness: 0.3, metalness: 0.8 });
  add(pipeGeo, pipeMat, -4, 0.5, 0, scene);
  add(pipeGeo, pipeMat, -2, 0.5, 0, scene);

  // Lighting
  scene.background = new THREE.Color(0x111111);
  const hemiLight = new THREE.HemisphereLight(0x333333, 0x111111, 0.8);
  scene.add(hemiLight);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(5, 5, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  // UI controls
  let throttle = 80;
  let lightsOn = false;
  let gridGlow = true;

  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (v) => {
    throttle = v;
    plume.scale.z = 0.8 + v * 0.01;
    plume.material.opacity = 0.4 + v * 0.006;
    for (let i = 0; i < 3; i++) {
      const ring = thruster.children[i + 1];
      ring.material.emissive = new THREE.Color(0x00ffff);
      ring.material.emissiveIntensity = v * 0.01;
    }
  });

  ui.addToggle('Test Cell Overhead Lights', false, (v) => {
    lightsOn = v;
    if (v) {
      keyLight.intensity = 2;
      scene.background = new THREE.Color(0x222222);
    } else {
      keyLight.intensity = 1.5;
      scene.background = new THREE.Color(0x111111);
    }
  });

  ui.addToggle('Grid Thermal Glow', true, (v) => {
    gridGlow = v;
    for (let i = 0; i < 3; i++) {
      const ring = thruster.children[i + 1];
      if (v) {
        ring.material.emissive = new THREE.Color(0x80ff80);
        ring.material.emissiveIntensity = 0.3;
      } else {
        ring.material.emissive = new THREE.Color(0x000000);
        ring.material.emissiveIntensity = 0;
      }
    }
  });

  // Camera setup
  camera.position.set(0, 3, 8);
  controls.target.set(0, 0.5, 0);
}