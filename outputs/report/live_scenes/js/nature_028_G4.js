export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7, metalness: 0.05 }, o));
  const basalt = M(0x2a2a2a), agate = M(0xe8e4e0, { roughness: 0.35 }), amethyst = M(0x6a1fbf, { roughness: 0.45, metalness: 0.15 }), quartz = M(0xf2f2f2, { roughness: 0.55, metalness: 0.2 }), smokey = M(0x8a8a8a, { roughness: 0.85 });

  scene.background = new THREE.Color(0x0a0a0e);
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x111111, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(6, 10, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const ground = new THREE.Group(); ground.userData.isGround = true; scene.add(ground);
  add(new THREE.BoxGeometry(12, 0.3, 8), M(0x1a1a1e, { roughness: 1 }), 0, -0.15, 0, ground);
  add(new THREE.BoxGeometry(9, 0.3, 5), M(0x2a2a30, { roughness: 1 }), 0, -0.45, 0, ground);
  add(new THREE.BoxGeometry(6, 0.3, 3), M(0x3a3a40, { roughness: 1 }), 0, -0.75, 0, ground);

  const geode = new THREE.Group(); geode.userData.isGround = true; scene.add(geode);
  const half = 1.6, r = 1.15, rim = 0.12;
  const left = add(new THREE.BoxGeometry(half * 2, 1.6, half * 2), basalt, 0, 0.8, 0, geode);
  const right = add(new THREE.BoxGeometry(half * 2, 1.6, half * 2), basalt, 0, 0.8, 0, geode);
  left.rotation.y = -Math.PI / 2; right.rotation.y = Math.PI / 2;
  add(new THREE.CylinderGeometry(rim, rim, 1.6, 12), agate, 0, 0.8, 0, geode);
  add(new THREE.CylinderGeometry(rim, rim, 1.6, 12), agate, 0, 0.8, 0, geode);
  const makePrism = (x, z, g) => {
    const p = new THREE.Group(); p.position.set(x, 0.8, z); geode.add(p);
    const hex = new THREE.CylinderGeometry(0.09, 0.09, 1.4, 6);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + Math.PI / 6;
      const s = add(hex, i % 2 ? amethyst : quartz, 0, 0.7, 0, p);
      s.rotation.z = a; s.rotation.x = Math.PI / 2;
    }
    return p;
  };
  for (let i = 0; i < 35; i++) {
    const a = i * Math.PI * 2 / 35, s = 0.5 + Math.random() * 0.5;
    makePrism(Math.cos(a) * s, Math.sin(a) * s, left);
    makePrism(Math.cos(a) * s, Math.sin(a) * s, right);
  }

  const clusters = new THREE.Group(); clusters.userData.isGround = true; scene.add(clusters);
  for (let i = 0; i < 3; i++) {
    const x = -2.2 + i * 1.6;
    for (let j = 0; j < 5; j++) {
      const s = add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 4), smokey, x, 0.15, -0.5 + j * 0.3, clusters);
      s.rotation.z = Math.random() * Math.PI * 2;
    }
  }

  camera.position.set(5.5, 4.2, 7.5); camera.lookAt(0, 0.9, 0);
  controls.target.set(0, 0.9, 0); controls.update();

  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, v => {
    const a = v * Math.PI / 180;
    left.rotation.y = -a; right.rotation.y = a;
  });
  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, v => {
    amethyst.emissive.setHex(0x330088); amethyst.emissiveIntensity = v * 1.6;
    quartz.emissive.setHex(0x222244); quartz.emissiveIntensity = v * 0.6;
    agate.emissive.setHex(0x6666aa); agate.emissiveIntensity = v * 0.9;
  });
  ui.addToggle('Mineral UV Inspection', false, v => {
    amethyst.color.setHex(v ? 0x00ffff : 0x6a1fbf);
    quartz.color.setHex(v ? 0x00ffff : 0xf2f2f2);
    agate.color.setHex(v ? 0x00ffff : 0xe8e4e0);
    smokey.color.setHex(v ? 0x00ffff : 0x8a8a8a);
    scene.background.setHex(v ? 0x001133 : 0x0a0a0e);
  });
}