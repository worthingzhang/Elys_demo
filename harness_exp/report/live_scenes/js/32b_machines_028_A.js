export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const ground = new THREE.PlaneGeometry(100, 100);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
  add(ground, groundMat, 0, 0, 0, scene);
  ground.rotateX(-Math.PI / 2);
  ground.userData.isGround = true;

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
  dirLight.position.set(10, 10, 10);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  scene.add(dirLight);

  const chassis = new THREE.Group();
  chassis.position.set(0, 0, 0);
  scene.add(chassis);

  // Chassis body (crimson)
  const bodyGeo = new THREE.BoxGeometry(6, 2, 2.5);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc00000, roughness: 0.3, metalness: 0.8 });
  add(bodyGeo, bodyMat, 0, 0.5, 0, chassis);

  // Crew cab (panoramic)
  const cabGeo = new THREE.BoxGeometry(2, 2.5, 2);
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xc00000, roughness: 0.3, metalness: 0.8 });
  add(cabGeo, cabMat, -2.5, 1.25, 0, chassis);

  // Side lockers (ribbed)
  const lockerGeo = new THREE.BoxGeometry(0.5, 1, 0.5);
  const lockerMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.6, metalness: 0.4 });
  add(lockerGeo, lockerMat, -1.5, 0.5, 0.5, chassis);
  add(lockerGeo, lockerMat, -1.5, 0.5, -0.5, chassis);

  // Roof lightbar (red-blue flashing)
  const lightbarGeo = new THREE.BoxGeometry(2.5, 0.2, 0.2);
  const lightbarMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.2, metalness: 0.9 });
  const lightbar = add(lightbarGeo, lightbarMat, -2.5, 2.5, 0, chassis);
  lightbar.userData.flashing = true;

  // Wheels (6, rubber)
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.5, 16);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.7 });
  const wheelPos = [[-3, 0, -1.25], [-3, 0, 1.25], [-1, 0, -1.25], [-1, 0, 1.25], [1, 0, -1.25], [1, 0, 1.25]];
  wheelPos.forEach(([x, y, z]) => add(wheelGeo, wheelMat, x, y, z, chassis));

  // Outriggers (4, yellow footpads)
  const outriggerGeo = new THREE.BoxGeometry(0.2, 0.5, 0.2);
  const outriggerMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.6 });
  const footpadGeo = new THREE.BoxGeometry(1, 0.1, 1);
  const footpadMat = new THREE.MeshStandardMaterial({ color: 0xffff00, roughness: 0.6 });
  const outriggerPos = [[-3.5, 0, -2], [-3.5, 0, 2], [3.5, 0, -2], [3.5, 0, 2]];
  outriggerPos.forEach(([x, y, z]) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    chassis.add(group);
    add(outriggerGeo, outriggerMat, 0, 0.25, 0, group);
    add(footpadGeo, footpadMat, 0, -0.05, 0, group);
  });

  // Turntable pedestal (rear, rotating)
  const turntable = new THREE.Group();
  turntable.position.set(0, 0.5, 0);
  chassis.add(turntable);
  const pedestalGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.3, 16);
  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.4 });
  add(pedestalGeo, pedestalMat, 0, 0, 0, turntable);

  // Hydraulic cylinders (twin)
  const cylinderGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.8, 16);
  const cylinderMat = new THREE.MeshStandardMaterial({ color: 0x808080, roughness: 0.4 });
  add(cylinderGeo, cylinderMat, -0.5, 0.5, 0, turntable);
  add(cylinderGeo, cylinderMat, 0.5, 0.5, 0, turntable);

  // Ladder boom (3-stage telescoping)
  const ladder = new THREE.Group();
  ladder.position.set(0, 0.5, 0);
  turntable.add(ladder);

  const stage1Geo = new THREE.BoxGeometry(0.3, 0.3, 8);
  const stage2Geo = new THREE.BoxGeometry(0.2, 0.2, 6);
  const stage3Geo = new THREE.BoxGeometry(0.15, 0.15, 4);
  const ladderMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, roughness: 0.3, metalness: 0.7 });

  const stage1 = add(stage1Geo, ladderMat, 0, 0, 0, ladder);
  const stage2 = add(stage2Geo, ladderMat, 0, 0, 0, ladder);
  const stage3 = add(stage3Geo, ladderMat, 0, 0, 0, ladder);

  // Rescue basket (guardrailed, water monitor)
  const basketGeo = new THREE.BoxGeometry(1, 0.5, 1);
  const basketMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, roughness: 0.3, metalness: 0.7 });
  const basket = add(basketGeo, basketMat, 0, 0, 0, ladder);
  basket.position.z = 8.5;
  basket.userData.level = true;

  const railGeo = new THREE.BoxGeometry(0.05, 0.5, 1.2);
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, roughness: 0.3, metalness: 0.7 });
  add(railGeo, railMat, -0.6, 0.25, 0, basket);
  add(railGeo, railMat, 0.6, 0.25, 0, basket);
  add(railGeo, railMat, 0, 0.25, -0.6, basket);
  add(railGeo, railMat, 0, 0.25, 0.6, basket);

  const nozzleGeo = new THREE.ConeGeometry(0.1, 0.3, 8);
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x0000ff, roughness: 0.3, metalness: 0.7 });
  add(nozzleGeo, nozzleMat, 0, 0.25, 0.5, basket);

  // UI Controls
  let elevation = 34, extension = 55, slew = 20;
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, (v) => {
    elevation = v;
    ladder.rotation.x = THREE.MathUtils.degToRad(elevation);
    basket.rotation.x = -ladder.rotation.x;
  });
  ui.addSlider('Ladder Extension', 0, 100, 55, 5, (v) => {
    extension = v;
    stage2.position.z = 0.01 * extension;
    stage3.position.z = 0.01 * extension;
  });
  ui.addSlider('Turret Slew', -120, 120, 20, 5, (v) => {
    slew = v;
    turntable.rotation.y = THREE.MathUtils.degToRad(slew);
  });

  // Update loop
  scene.update = (dt, elapsed) => {
    if (lightbar.userData.flashing) {
      lightbar.material.color.setHSL(0.66, 0.5, 0.5 + 0.5 * Math.sin(elapsed * 0.5));
    }
  };
}