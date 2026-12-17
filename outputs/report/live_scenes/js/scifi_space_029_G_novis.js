export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, Color } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, o = {}) => new MeshStandardMaterial(Object.assign({ color: c, metalness: 0.6, roughness: 0.4 }, o));
  const silver = M(0xbfc4cc), amber = M(0xffaa33, { emissive: 0xff8800, emissiveIntensity: 1.2 }), dark = M(0x2a2a2a), steel = M(0x8a8f96);

  scene.background = new Color(0x9fc4e8);
  scene.fog = new THREE.Fog(0x9fc4e8, 40, 120);

  // Grounded platform
  const pad = new Group(); pad.userData.isGround = true; scene.add(pad);
  add(new CylinderGeometry(11, 11, 0.6, 48), M(0x88aacc, { roughness: 0.5 }), 0, 0.3, 0, pad);
  add(new CylinderGeometry(11.6, 11.6, 0.15, 48), M(0x6688bb, { transparent: true, opacity: 0.35 }), 0, 0.75, 0, pad);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI * 2 / 12;
    add(new CylinderGeometry(0.12, 0.12, 2.2, 8), steel, Math.cos(a) * 10.5, 1.1, Math.sin(a) * 10.5, pad);
  }

  // Tapered lattice mast + collar
  const mast = new Group(); mast.position.set(0, 0, 0); scene.add(mast);
  add(new CylinderGeometry(0.55, 0.9, 14, 12), steel, 0, 7, 0, mast);
  add(new CylinderGeometry(0.35, 0.35, 3.2, 10), steel, 0, 15.6, 0, mast);
  add(new CylinderGeometry(1.6, 1.6, 0.5, 24), amber, 0, 16.6, 0, mast).rotation.x = Math.PI / 2;
  add(new CylinderGeometry(0.15, 0.15, 1.2, 8), M(0xff2200, { emissive: 0xff0000, emissiveIntensity: 1.5 }), 0, 17.4, 0, mast);

  // Floating aerostat nested in env group
  const env = new Group(); env.userData.floating = true; env.position.set(0, 16.6, 0); scene.add(env);
  const hull = add(new SphereGeometry(7.2, 32, 24, 0, Math.PI * 2, 0, Math.PI / 2), silver, 0, 0, 0, env);
  hull.scale.set(1, 0.65, 1);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI * 2 / 12;
    add(new CylinderGeometry(0.14, 0.14, 14, 8), amber, Math.cos(a) * 6.4, 7, Math.sin(a) * 6.4, env);
  }
  add(new BoxGeometry(3.2, 1.6, 2.4), dark, 0, -3.2, 0, env);
  add(new BoxGeometry(3.6, 0.9, 2.6), amber, 0, -4.6, 0, env).rotation.x = Math.PI / 2;
  add(new BoxGeometry(3.4, 0.5, 2.2), M(0x223344, { emissive: 0xffaa00, emissiveIntensity: 1.2 }), 0, -5.6, 0, env);
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * Math.PI * 2 / 3;
    add(new ConeGeometry(1.1, 2.6, 8), dark, Math.cos(a) * 3.6, 0.5, Math.sin(a) * 3.6, env);
  }

  // Twin nacelles on pylons
  const pyl = new Group(); pyl.position.set(0, 1.2, 0); env.add(pyl);
  add(new CylinderGeometry(0.25, 0.25, 2.2, 10), steel, 0, 1.1, 0, pyl);
  const nac = new Group(); nac.position.set(-2.6, 0, 0); pyl.add(nac);
  add(new CylinderGeometry(0.9, 0.9, 1.4, 12), dark, 0, 0.7, 0, nac);
  add(new CylinderGeometry(0.35, 0.35, 0.5, 10), amber, 0, 1.2, 0, nac);
  const nac2 = nac.clone(); nac2.position.set(2.6, 0, 0); pyl.add(nac2);

  // Lights
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x2a3a50, 0.9));
  const key = new THREE.DirectionalLight(0xfff0d0, 1.4);
  key.position.set(20, 30, 15); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -30; key.shadow.camera.right = 30; key.shadow.camera.top = 30; key.shadow.camera.bottom = -30;
  scene.add(key);

  // UI
  ui.addSlider('Aerostat Mooring Yaw', -55, 55, 18, 5, v => { env.rotation.y = v * Math.PI / 180; });
  ui.addSlider('Thruster Vector Pitch', -45, 90, 0, 5, v => { nac.rotation.x = nac2.rotation.x = v * Math.PI / 180; });
  ui.addToggle('Gondola & Mast Beacons', true, v => {
    amber.emissiveIntensity = v ? 1.2 : 0;
    M(0xff2200, { emissive: 0xff0000, emissiveIntensity: v ? 1.5 : 0 }).emissiveIntensity = v ? 1.5 : 0;
  });

  camera.position.set(32, 24, 36); camera.lookAt(0, 12, 0);
  controls.target.set(0, 12, 0); controls.update();
}