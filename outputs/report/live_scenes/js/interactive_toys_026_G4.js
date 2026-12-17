export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, mt = 0.6, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, metalness: mt, roughness: r });
  const steel = M(0x9aa0a6, 0.9, 0.25), brass = M(0xd46a1f, 0.8, 0.2), cobalt = M(0x1a5f8a, 0.8, 0.2), black = M(0x141618, 0.9, 0.15), rubber = M(0x2b2b2b, 0.0, 0.9);

  scene.background = new THREE.Color(0xf2f4f6);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f95, 0.7); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.6, 2.4, 1.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);

  const bench = new THREE.Group(); bench.userData.isGround = true; scene.add(bench);
  const rail = add(new THREE.BoxGeometry(1.6, 0.06, 0.14), steel, 0, 0.03, 0, bench);
  add(new THREE.BoxGeometry(1.6, 0.005, 0.005), rubber, 0, 0.065, 0.07, bench);
  add(new THREE.BoxGeometry(1.6, 0.005, 0.005), rubber, 0, 0.065, -0.07, bench);
  add(new THREE.BoxGeometry(0.005, 0.005, 0.14), rubber, -0.8, 0.03, 0, bench);
  add(new THREE.BoxGeometry(0.005, 0.005, 0.14), rubber, 0.8, 0.03, 0, bench);
  for (let i = -7; i <= 7; i++) add(new THREE.BoxGeometry(0.003, 0.005, 0.14), rubber, i * 0.16, 0.03, 0, bench);

  const postGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.5, 12);
  add(postGeo, black, -0.8, 0.25, 0, bench);
  add(postGeo, black, 0.8, 0.25, 0, bench);
  const rod = add(new THREE.CylinderGeometry(0.005, 0.005, 1.4, 8), steel, 0, 0.5, 0, bench);

  const massR = 0.035, massH = 0.06;
  const M1 = add(new THREE.CylinderGeometry(massR, massR, massH, 16), brass, -0.35, 0.5, 0, bench);
  const M2 = add(new THREE.CylinderGeometry(massR, massR, massH, 16), cobalt, 0.35, 0.5, 0, bench);
  const flagGeo = new THREE.BoxGeometry(0.02, 0.015, 0.015);
  const flag1 = add(flagGeo, M(0xff3333, 0.7, 0.3), -0.35, 0.55, 0, bench);
  const flag2 = add(flagGeo, M(0x3366cc, 0.7, 0.3), 0.35, 0.55, 0, bench);

  const springGeo = new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8);
  const springs = [];
  const addSpring = (x1, x2, y, z) => {
    const s = add(springGeo, steel, x1, y, z, bench);
    s.userData.spring = { x1, x2, y, z, len: Math.abs(x2 - x1) };
    return s;
  };
  const s1 = addSpring(-0.8, -0.35, 0.5, 0), s2 = addSpring(-0.35, 0.35, 0.5, 0), s3 = addSpring(0.35, 0.8, 0.5, 0);
  springs.push(s1, s2, s3);

  let phase = 45, phaseMode = false, autoOsc = true, t = 0;
  const apply = () => {
    const a = phaseMode ? -1 : 1;
    const p = phase * Math.PI / 180;
    const s = Math.sin(t * 2 + p), c = Math.cos(t * 2 + p);
    M1.position.set(-0.35 + a * s * 0.05, 0.5, 0);
    M2.position.set(0.35 + a * c * 0.05, 0.5, 0);
    flag1.position.set(-0.35 + a * s * 0.05, 0.55, 0);
    flag2.position.set(0.35 + a * c * 0.05, 0.55, 0);
    for (const s of springs) {
      const x = s.userData.x1 + (s.userData.x2 - s.userData.x1) * 0.5;
      s.position.set(x, s.userData.y, s.userData.z);
      s.rotation.z = Math.atan2(s.userData.x2 - s.userData.x1, s.userData.len);
    }
  };
  apply();

  ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, v => { phase = v; apply(); });
  ui.addToggle('Anti-Phase / In-Phase', false, v => { phaseMode = v; apply(); });
  ui.addToggle('Auto Oscillate', true, v => { autoOsc = v; });
  ui.addButton('Reset', () => { t = 0; apply(); });

  if (autoOsc) { let r = 0; const loop = () => { t += 0.016; apply(); r += 0.016; if (r > 10) r = 0; requestAnimationFrame(loop); }; loop(); }

  camera.position.set(1.4, 1.2, 1.6); camera.lookAt(0, 0.3, 0);
  controls.target.set(0, 0.3, 0); controls.update();
  return { update(dt) { if (autoOsc) { t += dt; apply(); } } };
}