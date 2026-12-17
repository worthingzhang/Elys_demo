export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { Group, Mesh, MeshStandardMaterial, CylinderGeometry, SphereGeometry, BoxGeometry, ConeGeometry, TorusGeometry, Color, HemisphereLight, DirectionalLight, PointLight, BufferGeometry, Float32BufferAttribute, Line, LineBasicMaterial, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, o = {}) => new MeshStandardMaterial(Object.assign({ color: c, metalness: 0.6, roughness: 0.5 }, o));

  scene.background = new Color(0x0a0f20);
  scene.fog = new THREE.Fog(0x0a0f20, 60, 160);

  // Grounded platform
  const deck = new Group(); deck.userData.isGround = true; scene.add(deck);
  add(new CylinderGeometry(14, 14, 0.6, 48), M(0x8a9fbf, { metalness: 0.7, roughness: 0.35 }), 0, 0.3, 0, deck);
  add(new CylinderGeometry(14.6, 14.6, 0.2, 48), M(0x6a7f9a, { transparent: true, opacity: 0.45, roughness: 0.2 }), 0, 0.6, 0, deck);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI * 2 / 12;
    add(new CylinderGeometry(0.12, 0.12, 2.2, 8), M(0xb8bcc8, { metalness: 0.9, roughness: 0.15 }), Math.cos(a) * 13.2, 1.1, Math.sin(a) * 13.2, deck);
  }

  // Mooring mast nested in platform
  const mast = new Group(); deck.add(mast);
  add(new CylinderGeometry(0.55, 0.55, 10, 12), M(0x9aa0a6, { metalness: 0.95, roughness: 0.18 }), 0, 5, 0, mast);
  add(new CylinderGeometry(0.35, 0.35, 6, 10), M(0x8a8f94, { metalness: 0.9, roughness: 0.22 }), 0, 13, 0, mast);
  add(new CylinderGeometry(1.6, 1.6, 0.5, 20), M(0xffaa00, { emissive: 0xffaa00, emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.35 }), 0, 15.25, 0, mast);

  // Aerostat envelope (floating, nose-first into collar)
  const aero = new Group(); aero.position.set(0, 15.25, 0); scene.add(aero);
  const env = add(new SphereGeometry(9, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), M(0xd8dde6, { metalness: 0.7, roughness: 0.45, roughness: 0.45 }), 0, 0, 0, aero);
  env.scale.set(1, 0.95, 1);
  for (let i = 0; i < 16; i++) {
    const r = add(new CylinderGeometry(0.14, 0.14, 18, 8), M(0xb8bcc8, { metalness: 0.85, roughness: 0.25 }), 0, 9, 0, aero);
    r.rotation.z = Math.PI / 2;
  }
  add(new SphereGeometry(0.5, 12, 8), M(0xffaa00, { emissive: 0xffaa00, emissiveIntensity: 1.2, metalness: 0.5, roughness: 0.3 }), 0, 9.5, 0, aero);

  // Tail fins (mirror, no intersection)
  [-1, 1].forEach(s => add(new ConeGeometry(2.2, 3.2, 10, 1, true), M(0xb8bcc8, { metalness: 0.7, roughness: 0.3 }), s * 4.2, 0, 0, aero));

  // Gondola cabin underslung along keel
  add(new BoxGeometry(3.2, 2.4, 4.6), M(0xe8eef5, { metalness: 0.7, roughness: 0.25 }), 0, -2.6, 0, aero);
  add(new SphereGeometry(0.35, 10, 8), M(0xffaa00, { emissive: 0xffaa00, emissiveIntensity: 1.4, metalness: 0.4, roughness: 0.35 }), 0, -1.6, 0, aero);

  // Twin ducted-fan nacelles on outrigger pylons
  [-1, 1].forEach(s => {
    add(new BoxGeometry(0.5, 1.6, 0.5), M(0x9aa0a6, { metalness: 0.9, roughness: 0.2 }), s * 3.6, 0, 0, aero);
    const nac = add(new CylinderGeometry(1.1, 1.3, 2.2, 12), M(0x2a3036, { metalness: 0.8, roughness: 0.3 }), s * 3.6, 0, 0, aero);
    nac.rotation.z = Math.PI / 2;
    add(new CylinderGeometry(0.35, 0.35, 0.5, 8), M(0x2a3036, { metalness: 0.8, roughness: 0.3 }), s * 3.6, 0.5, 0, aero);
  });

  // Mist banks
  add(new SphereGeometry(22, 16, 10), M(0x8a9fbf, { transparent: true, opacity: 0.18, roughness: 0.9 }), 0, -3, 0, scene);
  add(new SphereGeometry(18, 14, 8), M(0x6a7f9a, { transparent: true, opacity: 0.12, roughness: 0.9 }), 0, 1, 0, scene);

  // Lights
  scene.add(new HemisphereLight(0xffd9a0, 0x2a3036, 0.9));
  const key = new DirectionalLight(0xffe0b0, 1.4);
  key.position.set(22, 32, 16); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -30; key.shadow.camera.right = 30; key.shadow.camera.top = 30; key.shadow.camera.bottom = -30;
  scene.add(key);
  const beacon = new PointLight(0xffaa00, 2, 30); beacon.position.set(0, 15.25, 0); scene.add(beacon);

  camera.position.set(36, 26, 40); camera.lookAt(0, 12, 0);
  controls.target.set(0, 12, 0); controls.update();

  // UI
  ui.addSlider('Aerostat Mooring Yaw', -55, 55, 18, 5, v => { aero.rotation.y = v * Math.PI / 180; });
  ui.addSlider('Thruster Vector Pitch', -45, 90, 0, 5, v => { [-1, 1].forEach(s => { const n = aero.children[10 + s]; n.rotation.x = -v * Math.PI / 180; }); });
  ui.addToggle('Gondola & Mast Beacons', true, v => {
    aero.children[11].material.emissiveIntensity = v ? 1.4 : 0;
    aero.children[12].material.emissiveIntensity = v ? 1.4 : 0;
    beacon.intensity = v ? 2 : 0;
  });
  ui.addButton('Reset View', () => { camera.position.set(36, 26, 40); controls.target.set(0, 12, 0); controls.update(); });

  return { update() {} };
}