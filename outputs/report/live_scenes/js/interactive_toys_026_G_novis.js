export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, mt, r) => new THREE.MeshStandardMaterial({ color: c, metalness: mt, roughness: r });
  const alum = M(0xd8dde2, 0.5, 0.35), steel = M(0x8a8f96, 0.9, 0.25), black = M(0x1a1a1a, 0.8, 0.3), crimson = M(0xc41e2a, 0.7, 0.25), cobalt = M(0x1e5fcf, 0.7, 0.25), dial = M(0xff6b6b, 0.6, 0.3), rubber = M(0x2a2a2a, 0.1, 0.9), springMat = M(0x8a8a8a, 0.9, 0.15);

  scene.background = new THREE.Color(0xf2f4f6);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.7); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.6, 2.4, 1.4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key);

  // Grounded rail plinth
  const bench = new THREE.Group(); bench.userData.isGround = true; scene.add(bench);
  add(new THREE.BoxGeometry(1.6, 0.06, 0.5), alum, 0, 0.03, 0, bench);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.006, 0.06, 0.5), alum, -0.7 + i * 0.32, 0.03, 0, bench);
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), rubber, -0.7 + i * 0.32, 0.06, 0.22, bench);
  add(new THREE.BoxGeometry(1.6, 0.01, 0.02), alum, 0, 0.06, 0.24, bench);

  // End-anchor posts bolted at rail ends
  const postGeo = new THREE.BoxGeometry(0.03, 0.5, 0.03);
  add(postGeo, black, -0.8, 0.25, 0.24, bench);
  add(postGeo, black, 0.8, 0.25, 0.24, bench);
  for (let i = -1; i <= 1; i++) add(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 10), steel, -0.8 + i * 0.06, 0.52, 0.24, bench);

  // Guide rod spanning between posts
  const rod = add(new THREE.CylinderGeometry(0.005, 0.005, 1.6, 10), steel, 0, 0.5, 0.24, bench);

  // Mass groups (nested inside bench so grounded)
  const M1 = new THREE.Group(); M1.position.set(-0.3, 0.5, 0.24); bench.add(M1);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 16), crimson, 0, 0, 0, M1);
  add(new THREE.CylinderGeometry(0.003, 0.003, 0.09, 8), steel, 0, 0, 0, M1);
  const flag1 = add(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 8), dial, 0, 0.09, 0, M1);
  const M2 = new THREE.Group(); M2.position.set(0.3, 0.5, 0.24); bench.add(M2);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 16), cobalt, 0, 0, 0, M2);
  add(new THREE.CylinderGeometry(0.003, 0.003, 0.09, 8), steel, 0, 0, 0, M2);
  const flag2 = add(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 8), dial, 0, 0.09, 0, M2);

  // Three helical springs (left, center, right) nested in bench
  const springs = [];
  const makeSpring = (x0, x1, pitch, r) => {
    const s = new THREE.Group(); s.position.set(x0, 0.5, 0.24); bench.add(s);
    const geo = new THREE.CylinderGeometry(r, r, 0.06, 12);
    const coil = add(geo, springMat, 0, 0, 0, s);
    coil.rotation.z = Math.PI / 2;
    coil.userData = { pitch, r, x0, x1 };
    return s;
  };
  springs.push(makeSpring(-0.8, -0.3, 0.012, 0.005));
  springs.push(makeSpring(-0.3, 0.3, 0.012, 0.005));
  springs.push(makeSpring(0.3, 0.8, 0.012, 0.005));

  // UI state
  let phase = 45, auto = true, anti = false;
  const apply = () => {
    const t = Date.now() * 0.001;
    const a = anti ? -1 : 1;
    M1.position.x = Math.sin(t * 2 + phase * Math.PI / 180) * 0.12 * a;
    M2.position.x = Math.sin(t * 2 - phase * Math.PI / 180) * 0.12 * a;
    flag1.rotation.z = M1.position.x * 2;
    flag2.rotation.z = M2.position.x * 2;
    springs.forEach(s => {
      const sp = s.userData;
      const len = sp.x1 - sp.x0 + sp.pitch * 2;
      s.position.x = (sp.x0 + sp.x1) / 2;
      s.scale.y = len / 0.06;
    });
  };
  apply();

  ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, v => { phase = v; apply(); });
  ui.addToggle('Anti-Phase / In-Phase', false, v => { anti = v; apply(); });
  ui.addToggle('Auto Oscillate', true, v => { auto = v; });
  ui.addButton('Reset', () => { phase = 45; anti = false; apply(); });

  camera.position.set(1.4, 1.2, 1.6); camera.lookAt(0, 0.3, 0);
  controls.target.set(0, 0.3, 0); controls.update();

  return { update() { if (auto) apply(); } };
}