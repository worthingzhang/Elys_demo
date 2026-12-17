export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8B4513 });
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };

  const floor = add(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x8B4513, side: THREE.DoubleSide }), 0, 0, 0, scene);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.background = new THREE.Color(0x87CEEB);

  const light = new THREE.HemisphereLight(0x87CEEB, 0x202020, 1);
  scene.add(light);
  const dir = new THREE.DirectionalLight(0x404040, 1);
  dir.position.set(5, 5, 5);
  dir.castShadow.mapSize.set(1024, 1024);
  dir.shadow.bias = -0.0001;
  scene.add(dir);

  const loom = new THREE.Group();
  loom.userData.isGround = true;
  scene.add(loom);

  // Floor planks
  for (let i = 0; i < 10; i++) {
    const p = add(new THREE.BoxGeometry(1, 0.05, 1), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), i - 4.5, 0, 0, loom);
    p.rotation.x = -Math.PI / 2;
  }

  // Loom frame posts
  for (let i = 0; i < 4; i++) {
    const post = add(new THREE.BoxGeometry(0.2, 2, 0.2), new THREE.MeshStandardMaterial({ color: 0x2F4F4F }), i % 2 * 2 - 1, 0, i > 1 ? 1 : -1, loom);
    post.userData.isGround = true;
  }

  // Warp beam (rear)
  const warpBeam = add(new THREE.CylinderGeometry(0.3, 0.3, 2, 8), new THREE.MeshStandardMaterial({ color: 0x8B0000 }), 0, 0, 2, loom);
  warpBeam.rotation.x = -Math.PI / 2;

  // Cloth beam (front)
  const clothBeam = add(new THREE.CylinderGeometry(0.3, 0.3, 2, 8), new THREE.MeshStandardMaterial({ color: 0x00008B }), 0, 0, -2, loom);
  clothBeam.rotation.x = -Math.PI / 2;

  // Heddle frames
  const heddle1 = add(new THREE.BoxGeometry(0.1, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), -1, 0.5, 0, loom);
  const heddle2 = add(new THREE.BoxGeometry(0.1, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), 1, 0.5, 0, loom);
  heddle1.userData.floating = true;
  heddle2.userData.floating = true;

  // Shuttle
  const shuttle = add(new THREE.ConeGeometry(0.1, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x8B0000 }), 0, 0, 0, loom);
  shuttle.userData.floating = true;

  // Beater reed
  const beater = add(new THREE.BoxGeometry(0.2, 0.2, 0.8), new THREE.MeshStandardMaterial({ color: 0x000000 }), 0, 0, 0, loom);
  beater.userData.floating = true;

  // UI controls
  ui.addSlider('Harness Shed Phase', -1.0, 1.0, 0.65, 0.05, (v) => {
    heddle1.rotation.y = -Math.PI * v;
    heddle2.rotation.y = Math.PI * v;
  });

  ui.addSlider('Shuttle Throw X', -1.2, 1.2, 0.4, 0.1, (v) => {
    shuttle.position.x = v;
  });

  ui.addSlider('Beater Reed Swing', 0, 28, 8, 2, (v) => {
    beater.rotation.z = v * 0.1;
  });

  // Add warp threads
  const threads = [];
  for (let i = 0; i < 10; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 4), new THREE.MeshStandardMaterial({ color: 0x0000FF }));
    t.position.set(i - 4.5, 0, 0);
    t.rotation.x = -Math.PI / 2;
    loom.add(t);
    threads.push(t);
  }

  // Add cloth texture
  const cloth = add(new THREE.BoxGeometry(2, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x0000FF }), 0, 0, 0, loom);
  cloth.userData.floating = true;

  // Add flying shuttle bobbin
  const bobbin = add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xFF0000 }), 0, 0, 0, loom);
  bobbin.userData.floating = true;

  // Add reed comb teeth
  for (let i = 0; i < 10; i++) {
    const tooth = add(new THREE.BoxGeometry(0.02, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: 0x000000 }), i - 4.5, 0, 0, loom);
    tooth.rotation.x = -Math.PI / 2;
  }

  // Add shuttle track
  const track = add(new THREE.BoxGeometry(2, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), 0, 0, 0, loom);
  track.userData.floating = true;

  // Add cherry wood shuttle
  const shuttleWood = add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), 0, 0, 0, loom);
  shuttleWood.userData.floating = true;

  // Add brass tips
  const tip1 = add(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshStandardMaterial({ color: 0x8B0000 }), 0, 0, 0, loom);
  const tip2 = add(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshStandardMaterial({ color: 0x8B0000 }), 0, 0, 0, loom);
  tip1.position.set(0.05, 0, 0);
  tip2.position.set(-0.05, 0, 0);

  // Add indigo stripes
  const stripe = add(new THREE.BoxGeometry(0.05, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x00008B }), 0, 0, 0, loom);
  stripe.userData.floating = true;

  // Add cast iron brackets
  for (let i = 0; i < 4; i++) {
    const bracket = add(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x2F4F4F }), i % 2 * 2 - 1, 0, i > 1 ? 1 : -1, loom);
    bracket.userData.isGround = true;
  }

  // Add pulley castle
  const castle = add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2F4F4F }), 0, 0, 0, loom);
  castle.userData.floating = true;

  // Add warp threads
  for (let i = 0; i < 10; i++) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 1, 4), new THREE.MeshStandardMaterial({ color: 0x0000FF }));
    t.position.set(i - 4.5, 0, 0);
    t.rotation.x = -Math.PI / 2;
    loom.add(t);
  }

  // Add cloth texture
  const cloth = add(new THREE.BoxGeometry(2, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x0000FF }), 0, 0, 0, loom);
  cloth.userData.floating = true;

  // Add flying shuttle bobbin
  const bobbin = add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0xFF0000 }), 0, 0, 0, loom);
  bobbin.userData.floating = true;

  // Add reed comb teeth
  for (let i = 0; i < 10; i++) {
    const tooth = add(new THREE.BoxGeometry(0.02, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: 0x000000 }), i - 4.5, 0, 0, loom);
    tooth.rotation.x = -Math.PI / 2;
  }

  // Add shuttle track
  const track = add(new THREE.BoxGeometry(2, 0.05, 0.05), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), 0, 0, 0, loom);
  track.userData.floating = true;

  // Add cherry wood shuttle
  const shuttleWood = add(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 8), new THREE.MeshStandardMaterial({ color: 0x8B4513 }), 0, 0, 0, loom);
  shuttleWood.userData.floating = true;

  // Add brass tips
  const tip1 = add(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshStandardMaterial({ color: 0x8B0000 }), 0, 0, 0, loom);
  const tip2 = add(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshStandardMaterial({ color: 0x8B0000 }), 0, 0, 0, loom);
  tip1.position.set(0.05, 0, 0);
  tip2.position.set(-0.05, 0, 0);

  // Add indigo stripes
  const stripe = add(new THREE.BoxGeometry(0.05, 0.05, 0.1), new THREE.MeshStandardMaterial({ color: 0x00008B }), 0, 0, 0, loom);
  stripe.userData.floating = true;

  // Add cast iron brackets
  for (let i = 0; i < 4; i++) {
    const bracket = add(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x2F4F4F }), i % 2 * 2 - 1, 0, i > 1 ? 1 : -1, loom);
    bracket.userData.isGround = true;
  }

  // Add pulley castle
  const castle = add(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2F4F4F }), 0, 0,