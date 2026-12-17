export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  // Plasma plume & grid glow
  const plume = new THREE.Group();
  plume.position.y = 0;
  const plumeGeo = new THREE.ConeGeometry(2, 4, 8);
  const plumeMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.rotation.x = -Math.PI / 2;
  plume.add(plumeMesh);
  registry.plume = plume;

  // Thruster grid rings
  const gridGroup = new THREE.Group();
  gridGroup.position.y = 0;
  const ringGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.8, metalness: 0.6 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  gridGroup.add(ring);
  registry.grid = gridGroup;

  // Blast deflector
  const deflectorGeo = new THREE.CylinderGeometry(4, 4, 1, 16);
  const deflectorMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.9, metalness: 0.3 });
  const deflector = new THREE.Mesh(deflectorGeo, deflectorMat);
  deflector.rotation.x = -Math.PI / 2;
  deflector.position.y = 0;
  deflector.position.z = 4;
  registry.deflector = deflector;

  // Propellant tanks
  const tankGeo = new THREE.CylinderGeometry(0.8, 0.8, 3, 8);
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xaaaaaa, roughness: 0.7, metalness: 0.5 });
  const tank1 = new THREE.Mesh(tankGeo, tankMat);
  tank1.position.set(-3, 0, 0);
  registry.tank1 = tank1;

  // UI Controls
  ui.addSlider('Xenon Throttle', 0, 100, 80, 5, (val) => {
    plumeMesh.scale.set(val / 100 * 2, val / 100 * 2, val / 100 * 2);
    plumeMesh.material.opacity = val / 100 * 0.8 + 0.2;
    plumeMesh.material.transparent = true;
  });

  ui.addToggle('Test Cell Overhead Lights', false, (val) => {
    if (val) {
      scene.add(new THREE.DirectionalLight(0xffffff, 0.8));
    } else {
      scene.remove(scene.children.find(c => c.type === 'DirectionalLight'));
    }
  });

  ui.addToggle('Grid Thermal Glow', true, (val) => {
    if (val) {
      gridGroup.traverse(o => {
        if (o.isMesh) o.material.emissive = new THREE.Color(0x88ffaa);
        o.material.emissiveIntensity = 0.5;
      });
    } else {
      gridGroup.traverse(o => {
        if (o.isMesh) o.material.emissive = new THREE.Color(0x000000);
        o.material.emissiveIntensity = 0;
      });
    }
  });

  // Camera framing
  camera.position.set(0, 3, 12);
  controls.target.set(0, 0, 0);

  // Finalize scene
  scene.add(plume);
  scene.add(gridGroup);
  scene.add(deflector);
  scene.add(tank1);

  return { update(dt, elapsed) { } };
}