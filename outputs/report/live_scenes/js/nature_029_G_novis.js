export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  scene.background = new THREE.Color(0x9fc6e0);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x6b5a44, 0.9));
  const dir = new THREE.DirectionalLight(0xfff2d8, 1.6);
  dir.position.set(6, 9, 5);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  dir.shadow.camera.left = -12; dir.shadow.camera.right = 12;
  dir.shadow.camera.top = 12; dir.shadow.camera.bottom = -12;
  scene.add(dir);
  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  const beach = new THREE.Group(); beach.userData.isGround = true; scene.add(beach);
  const shingle = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.9, metalness: 0.15 });
  add(new THREE.BoxGeometry(14, 0.35, 10), shingle, 0, 0.175, 0, beach);
  add(new THREE.BoxGeometry(14, 0.15, 10), new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.95 }), 0, 0.5, 0, beach);
  add(new THREE.BoxGeometry(14, 0.15, 10), new THREE.MeshStandardMaterial({ color: 0x6b655a, roughness: 0.95 }), 0, 0.65, 0, beach);

  const cliff = new THREE.Group(); cliff.userData.isGround = true; scene.add(cliff);
  const rockMat = (c, r = 0.75, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const bands = [
    { y: 0.0, h: 1.6, c: 0xf2efe0, r: 0.7, m: 0.05 },
    { y: 1.6, h: 1.6, c: 0xc99a5a, r: 0.75, m: 0.05 },
    { y: 3.2, h: 1.6, c: 0x3a3f46, r: 0.85, m: 0.05 },
    { y: 4.8, h: 1.6, c: 0xf2e6c0, r: 0.7, m: 0.05 }
  ];
  const rock = new THREE.Group(); cliff.add(rock);
  bands.forEach((b, i) => {
    const g = new THREE.Group(); g.position.y = b.y + b.h / 2; cliff.add(g);
    add(new THREE.BoxGeometry(7.5, b.h, 3.2), rockMat(b.c, b.r, b.m), 0, 0, 0, g);
    add(new THREE.BoxGeometry(7.5, 0.15, 3.2), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.9 }), 0, b.h - 0.075, 0, g);
  });
  cliff.rotation.x = -0.42;

  const spiral = new THREE.Group(); cliff.add(spiral);
  const makeSpiral = (sx, sz, r, ribCount, y) => {
    const ribGeo = new THREE.TorusGeometry(r, r * 0.06, 8, ribCount);
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.85, metalness: 0.05 });
    const rib = add(ribGeo, ribMat, sx, y, sz, spiral);
    rib.rotation.x = Math.PI / 2;
    rib.rotation.z = Math.PI / 2;
    return rib;
  };
  const spirals = [];
  for (let i = 0; i < 3; i++) {
    const s = makeSpiral(-2.2 + i * 2.6, 1.2, 0.55 + i * 0.12, 14 + i * 2, 1.6 + i * 0.6);
    spirals.push(s);
  }

  const veinMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.4 });
  const vein = add(new THREE.BoxGeometry(0.12, 5.6, 0.12), veinMat, 0, 2.8, 0.6, cliff);
  vein.rotation.z = 0.35; vein.rotation.x = 0.35;

  const rod = new THREE.Group(); rod.position.set(-4.5, 0.15, 0); beach.add(rod);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a02a, roughness: 0.35, metalness: 0.9 });
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 12), brass, 0, 0.8, 0, rod);
  add(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: 0xff2211, roughness: 0.4, metalness: 0.6 }), 0, 1.7, 0, rod);

  camera.position.set(11, 7, 13); camera.lookAt(0, 2.5, 0);
  controls.target.set(0, 2.5, 0); controls.update();

  ui.addSlider('Raking Light Azimuth', -75, 75, 35, 5, (v) => {
    const a = v * Math.PI / 180;
    dir.position.set(Math.cos(a) * 10, 9, Math.sin(a) * 10);
    dir.target.position.set(0, 2.5, 0);
    dir.target.updateMatrixWorld();
    dir.castShadow = true;
  });
  ui.addSlider('Strata Explode Offset', 0.0, 0.6, 0.0, 0.05, (v) => {
    bands.forEach((b, i) => { const g = rock.children[i]; g.position.y = b.y + b.h / 2 + v * 0.5; });
  });
  ui.addToggle('Highlight Fossils & Vein', false, (v) => {
    spirals.forEach(s => s.material.emissive.set(v ? 0xffaa55 : 0x000000));
    vein.material.emissive.set(v ? 0xffaa55 : 0x000000);
  });
  return { update() {} };
}