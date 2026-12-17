export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Define helper function
  const add = (geo, mat, x, y, z, parent) => {
    if (!parent) throw new Error('Parent is undefined');
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  // Initialize scene
  if (!scene) throw new Error('Scene is undefined');
  if (!renderer) throw new Error('Renderer is undefined');

  // Set background
  scene.background = new THREE.Color(0x87CEEB);

  // Add lighting
  const hemi = new THREE.HemisphereLight(0x87CEEB, 0x202020, 0.5);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0x444444, 1);
  dir.position.set(5, 5, 5);
  dir.castShadow.mapSize.set(1024, 1024);
  scene.add(dir);

  // Build press base
  const press = new THREE.Group();
  press.userData.isGround = true;
  const pressBase = add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, press);
  press.position.set(0, 0, 0);

  // Press frame
  const frame = new THREE.Group();
  frame.userData.isGround = true;
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, frame);
  frame.position.set(0, 0, 0);
  press.add(frame);

  // Cylinder carriage
  const cyl = new THREE.Group();
  cyl.userData.floating = true;
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, cyl);
  cyl.position.set(0, 0.5, 0);
  press.add(cyl);

  // Hand crank
  const crank = new THREE.Group();
  crank.userData.floating = true;
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, crank);
  crank.position.set(0, 0.5, 0);
  cyl.add(crank);

  // Type-case cabinet
  const typeCase = new THREE.Group();
  typeCase.userData.isGround = true;
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, typeCase);
  typeCase.position.set(3, 0, 0);
  press.add(typeCase);

  // Inking slab table
  const table = new THREE.Group();
  table.userData.isGround = true;
  add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x333333 }), 0, 0, 0, table);
  table.position.set(-2, 0, 0);
  press.add(table);

  // Marble slab
  const marble = new THREE.Mesh(
    new THREE.BoxGeometry(1, 0.2, 1),
    new THREE.MeshStandardMaterial({ color: 0xCCCCCC })
  );
  marble.position.set(0, 0.1, 0);
  table.add(marble);

  // Brayer roller
  const brayer = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  brayer.position.set(0, 0.1, 0.2);
  table.add(brayer);

  // Ink tins
  const tin1 = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0x800000 })
  );
  tin1.position.set(0.2, 0.1, 0.2);
  table.add(tin1);

  // Poster drying rods
  const rod1 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2),
    new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  rod1.position.set(0, 1.5, 0);
  rod1.userData.floating = true;
  scene.add(rod1);

  const rod2 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 2),
    new THREE.MeshStandardMaterial({ color: 0x888888 })
  );
  rod2.position.set(0, 1.5, 2);
  rod2.userData.floating = true;
  scene.add(rod2);

  // Poster sheets
  const poster1 = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0x0000FF })
  );
  poster1.position.set(0, 1.5, 0.5);
  poster1.userData.floating = true;
  scene.add(poster1);

  const poster2 = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: 0x0000FF })
  );
  poster2.position.set(0, 1.5, 1.5);
  poster2.userData.floating = true;
  scene.add(poster2);

  // UI
  ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, (v) => {
    cyl.position.z = v;
    crank.rotation.z = v * 2;
  });

  ui.addToggle('Work Pendant Lamp', true, (v) => {
    dir.intensity = v ? 1 : 0;
  });

  ui.addSlider('Poster Color', 0, 2, 1, 0.1, (v) => {
    poster1.material.color.set(v < 1 ? 0x0000FF : v < 2 ? 0xFF4500 : 0x800000);
    poster2.material.color.set(poster1.material.color);
  });

  ui.addButton('Swap Ink Color', () => {
    const colors = [0x800000, 0x0000FF, 0xFF4500];
    const idx = (table.children[0].material.color.r * 3) | 0;
    table.children[0].material.color.set(colors[(idx + 1) % 3]);
    brayer.material.color.set(colors[(idx + 1) % 3]);
    poster1.material.color.set(colors[(idx + 1) % 3]);
    poster2.material.color.set(colors[(idx + 1) % 3]);
  });

  // Add all to scene
  scene.add(press);
  scene.add(typeCase);
  scene.add(table);
  scene.add(rod1);
  scene.add(rod2);
  scene.add(poster1);
  scene.add(poster2);
}