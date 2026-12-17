export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  scene.background = new THREE.Color(0x9fc6e0);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x6b5a44, 0.9));
  const key = new THREE.DirectionalLight(0xfff2d8, 1.6);
  key.position.set(6, 10, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -12; key.shadow.camera.right = 12;
  key.shadow.camera.top = 12; key.shadow.camera.bottom = -12;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.5); fill.position.set(-6, 6, -6); scene.add(fill);

  const add = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  };
  const M = (c, r = 0.7, mt = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });

  const beach = new THREE.Group(); beach.userData.isGround = true; scene.add(beach);
  add(new THREE.BoxGeometry(14, 0.35, 10), M(0xd8d2c8, 0.95), 0, 0.175, 0, beach);
  add(new THREE.BoxGeometry(12, 0.25, 8), M(0xbfb4a8, 0.9), 0, 0.3, 0, beach);
  add(new THREE.BoxGeometry(10, 0.2, 6), M(0x9a9082, 0.95), 0, 0.4, 0, beach);

  const cliff = new THREE.Group(); cliff.userData.isGround = true; scene.add(cliff);
  cliff.rotation.x = -0.35; cliff.position.y = 0.5;
  const bands = [
    { col: 0xf2efe0, mat: M(0xf2efe0, 0.85) },
    { col: 0xc99a5a, mat: M(0xc99a5a, 0.8) },
    { col: 0x3a3f45, mat: M(0x3a3f45, 0.9) },
    { col: 0xf0e2b8, mat: M(0xf0e2b8, 0.75) }
  ];
  const strata = new THREE.Group(); cliff.add(strata);
  bands.forEach((b, i) => {
    const g = new THREE.Group(); g.position.y = i * 1.15; strata.add(g);
    add(new THREE.BoxGeometry(9, 1.15, 5), b.mat, 0, 0, 0, g);
  });

  const ammoniteMat = M(0x2a2f35, 0.95, 0.1);
  const ammonites = [];
  [-2.2, 0, 2.2].forEach(x => {
    const a = new THREE.Group(); a.position.set(x, 0.55, 0); cliff.add(a);
    const s = add(new THREE.CylinderGeometry(0.55, 0.65, 1.6, 16), ammoniteMat, 0, 0, 0, a);
    s.rotation.x = -0.35; s.rotation.z = 0.15; ammonites.push(a);
  });

  const veinMat = M(0xf2f2f2, 0.3, 0.9);
  const vein = add(new THREE.BoxGeometry(0.22, 10, 0.22), veinMat, 0, 0, 0, cliff);
  vein.rotation.z = 0.35; vein.rotation.x = 0.15;

  const scale = new THREE.Group(); scale.position.set(-4.5, 0.15, 0); beach.add(scale);
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), M(0xc9a03a, 0.5), 0, 0, 0, scale);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.06), M(0xff3300, 0.3), 0, 0.85, 0, scale);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.06), M(0xff3300, 0.3), 0, 1.45, 0, scale);

  ui.addSlider('Raking Light Azimuth', -75, 75, 35, 5, v => {
    const r = v * Math.PI / 180;
    key.position.set(Math.cos(r) * 12, 10, Math.sin(r) * 12);
    key.target.position.set(0, 0, 0); key.target.updateMatrixWorld();
  });
  ui.addSlider('Strata Explode Offset', 0.0, 0.6, 0.0, 0.05, v => {
    bands.forEach((b, i) => { const g = strata.children[i]; g.position.y = i * 1.15 + v * 0.5; });
  });
  ui.addToggle('Highlight Fossils & Vein', false, v => {
    ammoniteMat.emissive.set(v ? 0x334455 : 0x000000);
    veinMat.emissive.set(v ? 0xffddaa : 0x000000);
  });

  camera.position.set(9, 7, 11); camera.lookAt(0, 2.5, 0);
  if (controls) { controls.target.set(0, 2.5, 0); controls.update(); }
}