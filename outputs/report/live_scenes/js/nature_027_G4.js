export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  scene.background = new THREE.Color(0x8a3a10);
  const earthMat = new THREE.MeshStandardMaterial({ color: 0xd2691e, roughness: 0.95 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 0.9 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0xb8b8b0, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4a7a2a, roughness: 0.9 });
  const dryMat = new THREE.MeshStandardMaterial({ color: 0xc98a3a, roughness: 0.9 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2a4a6a, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.75 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xc9a02a, roughness: 0.9 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.95 });

  scene.add(new THREE.HemisphereLight(0xffb070, 0x3a2010, 0.9));
  const sun = new THREE.DirectionalLight(0xffa050, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -60; sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60; sun.shadow.camera.bottom = -60;
  scene.add(sun);

  const pad = new THREE.Group(); pad.userData.isGround = true; scene.add(pad);
  add(new THREE.CylinderGeometry(26, 26, 0.6, 24), earthMat, 0, 0.3, 0, pad);
  add(new THREE.CylinderGeometry(22, 22, 0.4, 20), earthMat, 0, 0.7, 0, pad);
  const rim = add(new THREE.TorusGeometry(14, 0.5, 8, 32), earthMat, 0, 0.9, 0, pad);
  rim.rotation.x = Math.PI / 2;
  const water = add(new THREE.CylinderGeometry(13, 13, 0.2, 24), waterMat, 0, 1.1, 0, pad);
  water.rotation.x = Math.PI / 2;

  const kopje = new THREE.Group(); kopje.userData.isGround = true; scene.add(kopje);
  const rockY = 0.9;
  [[-5, 0], [5, 0], [0, 5], [0, -5], [3, 3]].forEach(([x, z]) => {
    const r = 3.2 + Math.random() * 1.6;
    add(new THREE.SphereGeometry(r, 12, 12), rockMat, x * r, rockY, z * r, kopje);
  });
  [[-4, 1], [4, 1], [0, 6]].forEach(([x, z]) => {
    const r = 2.4 + Math.random() * 1.2;
    add(new THREE.SphereGeometry(r, 10, 10), rockMat, x * r, rockY + r * 0.55, z * r, kopje);
  });

  const trunk = new THREE.Group(); trunk.position.set(0, 0, 0); scene.add(trunk);
  add(new THREE.CylinderGeometry(2.6, 1.4, 10, 16), barkMat, 0, 5, 0, trunk);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.6;
    add(new THREE.CylinderGeometry(0.5, 0.5, 7, 10), barkMat, Math.cos(a) * 1.1, 5.5, Math.sin(a) * 1.1, trunk);
  }
  const crown = new THREE.Group(); crown.position.set(0, 10, 0); trunk.add(crown);
  const boughs = [];
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 0.9, s = 0.5 + i * 0.15;
    const b = add(new THREE.CylinderGeometry(0.35, 0.15, 14, 8), barkMat, Math.cos(a) * s, 10, Math.sin(a) * s, crown);
    b.rotation.z = -0.35 + i * 0.12;
    b.rotation.x = 0.15 - i * 0.08;
    const pad = add(new THREE.PlaneGeometry(6, 6), leafMat, Math.cos(a) * s * 1.6, 14, Math.sin(a) * s * 1.6, crown);
    pad.rotation.x = -Math.PI / 2;
    boughs.push({ b, pad });
  }

  const tufts = new THREE.Group(); tufts.position.set(0, 0, 0); scene.add(tufts);
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.7, r = 12 + Math.random() * 6;
    add(new THREE.CylinderGeometry(0.35, 0.5, 1.6, 6), grassMat, Math.cos(a) * r, 0.8, Math.sin(a) * r, tufts);
  }
  const stones = new THREE.Group(); stones.position.set(0, 0, 0); scene.add(stones);
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 1.1, r = 10 + Math.random() * 4;
    add(new THREE.SphereGeometry(0.7, 8, 8), stoneMat, Math.cos(a) * r, 0.4, Math.sin(a) * r, stones);
  }

  camera.position.set(28, 18, 32);
  camera.lookAt(0, 6, 0);
  controls.target.set(0, 6, 0);
  controls.update();

  let dry = true, full = 0.85;
  const apply = () => {
    earthMat.color.set(dry ? 0xc98a3a : 0x2f6b3a);
    barkMat.color.set(dry ? 0xb8b8b0 : 0x8a7a66);
    leafMat.color.set(dry ? 0x4a7a2a : 0x2f6b3a);
    waterMat.color.set(dry ? 0x2a4a6a : 0x4a7a2a);
    waterMat.opacity = dry ? 0.75 : 0.95;
    grassMat.color.set(dry ? 0xc9a02a : 0x2f6b3a);
    boughs.forEach(({ b, pad }) => { b.scale.setScalar(full); pad.scale.setScalar(full); });
  };
  apply();

  ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, v => {
    sun.position.set(0, v, 0);
    sun.intensity = 1.2 + (v - 20) / 20;
  });
  ui.addToggle('Wet / Dry Season', false, v => { dry = v; apply(); });
  ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, v => { full = v; apply(); });
  return { update() {} };
}