export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };
  scene.background = new THREE.Color(0x2a1408);
  const earthMat = new THREE.MeshStandardMaterial({ color: 0xd2691e, roughness: 0.95 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 0.9 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0xbfc4c8, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4a6b2a, roughness: 0.7 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xc9a32a, roughness: 1 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.9 });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.7, metalness: 0.1 });

  // Grounded savanna pad
  const pad = new THREE.Group(); pad.userData.isGround = true; scene.add(pad);
  add(new THREE.CylinderGeometry(26, 26, 0.6, 32), earthMat, 0, 0.3, 0, pad);
  add(new THREE.CylinderGeometry(22, 22, 0.4, 32), clayMat, 0, 0.7, 0, pad);
  add(new THREE.CylinderGeometry(18, 18, 0.3, 32), clayMat, 0, 1.05, 0, pad);

  // Recessed oval waterhole (grounded)
  const water = new THREE.Group(); water.userData.isGround = true; scene.add(water);
  add(new THREE.CylinderGeometry(3.2, 3.2, 0.15, 32), clayMat, 0, 0.075, 0, water);
  add(new THREE.SphereGeometry(3.0, 24, 16), new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.15, metalness: 0.2 }), 0, 0.15, 0, water);

  // Stepped granite kopje cluster (grounded)
  const kopje = new THREE.Group(); kopje.userData.isGround = true; scene.add(kopje);
  const rockSizes = [10, 8, 6, 5, 4];
  rockSizes.forEach((r, i) => {
    const g = new THREE.SphereGeometry(r, 16, 12);
    const m = rockMat.clone();
    m.color.setHSL(0.12 + i * 0.06, 0.55, 0.55 + i * 0.05);
    add(g, m, (i - 2) * 5.5, r * 0.6 + i * 0.9, (i % 3) * 4.5, kopje);
  });

  // Bottle-trunk baobab rooted on kopje terrace
  const trunk = new THREE.Group(); trunk.position.set(0, 10, 0); kopje.add(trunk);
  add(new THREE.CylinderGeometry(2.6, 1.4, 14, 16), barkMat, 0, 7, 0, trunk);
  for (let i = 0; i < 4; i++) {
    const r = add(new THREE.CylinderGeometry(0.55 + i * 0.25, 0.55 + i * 0.25, 3.2, 10), barkMat, (i - 1) * 1.6, -1.6, 0, trunk);
    r.rotation.z = Math.PI / 2;
  }

  // Seven crown boughs + olive pads at tips
  const crown = new THREE.Group(); crown.position.set(0, 14, 0); trunk.add(crown);
  const boughs = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.92, r = 2.2 + i * 0.3;
    const b = add(new THREE.CylinderGeometry(0.22, 0.18, 10, 8), barkMat, Math.cos(a) * r, 5, Math.sin(a) * r, crown);
    b.rotation.z = -Math.cos(a) * 0.15; b.rotation.x = Math.sin(a) * 0.15;
    const pad = add(new THREE.PlaneGeometry(2.6, 2.6), leafMat, Math.cos(a) * r * 1.1, 10.5, Math.sin(a) * r * 1.1, crown);
    pad.rotation.x = -Math.PI / 2;
    boughs.push({ b, pad });
  }

  // Grass tussocks and bleached acacia stones (grounded)
  const grass = new THREE.Group(); grass.userData.isGround = true; scene.add(grass);
  for (let i = 0; i < 10; i++) {
    const x = (i % 4) * 4 - 8, z = Math.floor(i / 4) * 3 - 5;
    add(new THREE.CylinderGeometry(0.35, 0.5, 1.6, 8), grassMat, x, 0.8, z, grass);
  }
  const stones = new THREE.Group(); stones.userData.isGround = true; scene.add(stones);
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 6, z = (i % 2) * 4;
    add(new THREE.SphereGeometry(0.7, 10, 8), stoneMat, x, 0.35, z, stones);
  }

  // Lights
  scene.add(new THREE.HemisphereLight(0xffb060, 0x221008, 0.9));
  const sun = new THREE.DirectionalLight(0xffa040, 1.6);
  sun.position.set(0, 20, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -30; sun.shadow.camera.right = 30;
  sun.shadow.camera.top = 30; sun.shadow.camera.bottom = -30;
  scene.add(sun);

  camera.position.set(26, 18, 30); camera.lookAt(0, 8, 0);
  controls.target.set(0, 8, 0); controls.update();

  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, (v) => {
    sun.position.set(0, v, 12); sun.intensity = 1.2 + (v - 20) / 10;
  });
  ui.addToggle('Wet / Dry Season', false, (v) => {
    earthMat.color.set(v ? 0x2f7a3a : 0xd2691e);
    leafMat.color.set(v ? 0x2a6b2a : 0x4a802a);
    grassMat.color.set(v ? 0x2a6a1a : 0xc9a32a);
    water.visible = v;
    water.children[0].material.opacity = v ? 0.9 : 0.15;
  });
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, (v) => {
    boughs.forEach(({ pad }) => pad.scale.setScalar(v));
  });
  return { update() {} };
}