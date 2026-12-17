export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent = scene) => {
    const obj = new THREE.Mesh(geo, mat);
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.5);
  keyLight.position.set(5, 5, 5);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  scene.add(keyLight);

  const pressGroup = new THREE.Group();
  pressGroup.position.set(-1.5, 0, 0);
  scene.add(pressGroup);

  // Press bed rails
  add(new THREE.BoxGeometry(2, 0.1, 0.2), new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.3 }), 0, 0.1, 0, pressGroup);

  // Press side frames
  add(new THREE.BoxGeometry(0.2, 0.8, 0.2), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 }), -1.1, 0, 0, pressGroup);
  add(new THREE.BoxGeometry(0.2, 0.8, 0.2), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 }), 1.1, 0, 0, pressGroup);

  // Impression cylinder (initially at -0.3)
  const cylinder = add(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16), new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.3 }), 0, 0.4, 0, pressGroup);
  cylinder.userData.carriagePos = -0.3;

  // Hand crank wheel
  const wheel = add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 16, 8), new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.4 })), 0, 0.4, 0.8, pressGroup);
  wheel.userData.angle = 0;

  // Type-case cabinet
  const typeCase = new THREE.Group();
  typeCase.position.set(0.5, 0, 0);
  scene.add(typeCase);

  const caseBody = add(new THREE.BoxGeometry(1.2, 1.2, 0.3), new THREE.MeshStandardMaterial({ color: 0x664422, roughness: 0.7 }), 0, 0.6, 0, typeCase);
  const caseTop = add(new THREE.BoxGeometry(1.2, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: 0x553311, roughness: 0.6 }), 0, 1.2, 0, typeCase);
  const caseSlope = add(new THREE.BoxGeometry(0.8, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: 0x553311, roughness: 0.6 }), 0, 1.0, 0, typeCase);
  caseSlope.rotation.x = -Math.PI / 6;

  // Grid compartments (simplified)
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 3; j++) {
      const x = -0.5 + i * 0.25;
      const z = -0.1 + j * 0.1;
      add(new THREE.BoxGeometry(0.1, 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.3 }), x, 0.7, z, typeCase);
    }
  }

  // Inking table
  const tableGroup = new THREE.Group();
  tableGroup.position.set(2, 0, 0);
  scene.add(tableGroup);

  const tableTop = add(new THREE.BoxGeometry(1.2, 0.05, 1.2), new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.7 }), 0, 0.2, 0, tableGroup);
  const tableLegs = add(new THREE.BoxGeometry(0.1, 0.8, 0.1), new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.6 }), -0.6, 0, 0, tableGroup);
  add(new THREE.BoxGeometry(0.1, 0.8, 0.1), new THREE.MeshStandardMaterial({ color: 0x654321, roughness: 0.6 }), 0.6, 0, 0, tableGroup);

  // Marble inking slab
  add(new THREE.BoxGeometry(0.6, 0.05, 0.6), new THREE.MeshStandardMaterial({ color: 0xCCCCCC, roughness: 0.1 }), 0, 0.25, 0, tableGroup);

  // Brayer roller
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.2 }), 0, 0.3, 0.3, tableGroup);

  // Ink tins
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0xFF0000 }), -0.3, 0.3, 0.3, tableGroup);
  add(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 16), new THREE.MeshStandardMaterial({ color: 0x0000FF }), 0.3, 0.3, 0.3, tableGroup);

  // Drying rack (floating)
  const dryingGroup = new THREE.Group();
  dryingGroup.position.set(0, 1.5, 0);
  dryingGroup.userData.floating = true;
  scene.add(dryingGroup);

  const rod = add(new THREE.BoxGeometry(2, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, dryingGroup);
  for (let i = 0; i < 4; i++) {
    const poster = add(new THREE.PlaneGeometry(0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.8 }), -0.8 + i * 0.4, 0, 0, dryingGroup);
    poster.rotation.x = -Math.PI / 2;
    poster.position.y = 0.1;
    poster.position.z = 0.1;
    poster.userData.color = 0xFF0000;
  }

  // Pendant lamp
  const lamp = new THREE.PointLight(0xFFA500, 1, 3);
  lamp.position.set(0, 2, 0);
  lamp.userData.active = true;
  scene.add(lamp);

  // UI
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (v) => {
    cylinder.position.x = v;
    wheel.rotation.z = v * 2 * Math.PI;
  });

  ui.addButton('Swap Ink Color', () => {
    const colors = [0xFF0000, 0x0000FF, 0xFFA500];
    const idx = (dryingGroup.children[1].userData.color === colors[2] ? 0 : dryingGroup.children[1].userData.color === colors[0] ? 1 : 2);
    const newColor = colors[idx];
    dryingGroup.children[1].userData.color = newColor;
    dryingGroup.children[1].material.color.set(newColor);
    dryingGroup.children[2].material.color.set(newColor);
    dryingGroup.children[3].material.color.set(newColor);
    dryingGroup.children[4].material.color.set(newColor);
    tableGroup.children[1].material.color.set(newColor);
    tableGroup.children[2].material.color.set(newColor);
  });

  ui.addToggle('Work Pendant Lamp', true, (v) => {
    lamp.userData.active = v;
    lamp.intensity = v ? 1 : 0;
  });

  // Camera setup
  camera.position.set(2, 2, 3);
  camera.lookAt(0, 0.5, 0);
}