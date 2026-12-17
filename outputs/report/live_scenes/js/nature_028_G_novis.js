export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0.05 }, o));
  const basalt = M(0x2a2a2e), agate = M(0xdfe6ee, { roughness: 0.35 }), amethyst = M(0x7a2fd8, { transparent: true, opacity: 0.75, roughness: 0.25, emissive: 0x220055, emissiveIntensity: 0.4 });
  const quartz = M(0xe8f0f5, { transparent: true, opacity: 0.6, roughness: 0.3, emissive: 0x222222, emissiveIntensity: 0.15 });
  const smokey = M(0x6b6f7a, { roughness: 0.7 });

  scene.background = new THREE.Color(0x14161c);
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x221122, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(6, 10, 8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -10; key.shadow.camera.right = 10; key.shadow.camera.top = 10; key.shadow.camera.bottom = -10;
  scene.add(key);

  const ground = new THREE.Group(); ground.userData.isGround = true; scene.add(ground);
  add(new THREE.BoxGeometry(12, 0.3, 8), M(0x222a33), 0, -0.15, 0, ground);
  add(new THREE.BoxGeometry(10, 0.25, 6), M(0x3a4450), 0, -0.35, 0, ground);
  add(new THREE.BoxGeometry(8, 0.2, 4), M(0x55606c), 0, -0.55, 0, ground);

  const half = (side, x, z) => {
    const h = new THREE.Group(); h.position.set(x, 0, z); ground.add(h);
    const shell = add(new THREE.CylinderGeometry(1.6, 1.9, 1.4, 24), basalt, 0, 0.7, 0, h);
    shell.rotation.y = side === 'left' ? -0.5 : 0.5;
    const rim = add(new THREE.CylinderGeometry(1.55, 1.55, 0.12, 24), agate, 0, 0.92, 0, h);
    rim.rotation.y = side === 'left' ? -0.5 : 0.5;
    return h;
  };
  const left = half('left', -1.6, 0), right = half('right', 1.6, 0);
  const pivot = new THREE.Group(); pivot.position.set(0, 0, 0); ground.add(pivot);
  pivot.add(left); pivot.add(right);

  const makePrism = (parent, r, theta, phi, side) => {
    const p = new THREE.Group(); p.position.set(r * Math.cos(theta), 0.7, r * Math.sin(theta));
    p.rotation.y = phi; p.rotation.x = -theta; p.rotation.z = phi;
    const hex = add(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 6), amethyst, 0, 0, 0, p);
    hex.scale.set(1, 1.2, 1); hex.rotation.x = Math.PI / 2;
    parent.add(p);
    return p;
  };
  const addPrisms = (side, n) => {
    const g = new THREE.Group(); g.position.set(0, 0, 0); g.rotation.y = side === 'left' ? -0.5 : 0.5; pivot.add(g);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, r = 0.5 + (i % 3) * 0.35;
      makePrism(g, r, a, 0.35, side);
    }
    return g;
  };
  const leftPrisms = addPrisms('left', 18), rightPrisms = addPrisms('right', 17);

  const clusters = new THREE.Group(); clusters.position.set(-2.2, 0, 1.2); ground.add(clusters);
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Group(); c.position.set(-1.2 + i * 1.4, 0, 0); clusters.add(c);
    for (let j = 0; j < 6; j++) {
      const s = add(new THREE.SphereGeometry(0.12 + (j % 3) * 0.04, 8, 6), smokey, 0, 0.18, 0, c);
      s.scale.set(1, 1.4, 1);
    }
  }

  camera.position.set(6, 4.5, 8); camera.lookAt(0, 0.9, 0); controls.target.set(0, 0.9, 0); controls.update();

  ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, (v) => {
    const a = v * Math.PI / 180;
    pivot.rotation.y = a;
  });
  ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, (v) => {
    amethyst.opacity = v; amethyst.emissiveIntensity = v * 0.4;
    agate.emissiveIntensity = v * 0.25;
  });
  ui.addToggle('Mineral UV Inspection', false, (v) => {
    amethyst.color.set(v ? 0x00ffff : 0x7a2fd8);
    amethyst.emissive.set(v ? 0x00ffff : 0x220055);
    agate.color.set(v ? 0x00ffff : 0xdfe6ee);
    agate.emissive.set(v ? 0x00ffff : 0x222222);
    smokey.color.set(v ? 0x00ffff : 0x6b6f7a);
    smokey.emissive.set(v ? 0x00ffff : 0x222222);
  });
  ui.addButton('Reset View', () => { camera.position.set(6, 4.5, 8); controls.target.set(0, 0.9, 0); controls.update(); });

  return { update() {} };
}