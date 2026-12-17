export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, MeshStandardMaterial, Mesh, Group, Color, MathUtils } = THREE;
  scene.background = new Color(0x1a2030);
  scene.add(new THREE.HemisphereLight(0x8899ff, 0x221133, 0.9));
  const dir = new THREE.DirectionalLight(0xffffff, 1.6);
  dir.position.set(4, 7, 5); dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024); dir.shadow.bias = -0.0005;
  scene.add(dir);
  camera.position.set(3.2, 2.6, 4.4); controls.target.set(0, 0.5, 0); controls.update();

  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  };
  const M = (c, mt = 0.9, r = 0.35) => new MeshStandardMaterial({ color: c, metalness: mt, roughness: r });

  const plinth = new Group(); plinth.userData.isGround = true; scene.add(plinth);
  add(new BoxGeometry(2.6, 0.35, 3.2), M(0x1a1a22, 0.85, 0.3), 0, 0.175, 0, plinth);
  add(new BoxGeometry(2.2, 0.12, 2.6), M(0x2a2a33, 0.9, 0.25), 0, 0.29, 0, plinth);

  const head = new Group(); head.position.y = 0.45; scene.add(head);
  add(new BoxGeometry(1.6, 0.5, 1.6), M(0xd8dde6, 0.85, 0.2), 0, 0.25, 0, head);
  add(new BoxGeometry(1.4, 0.06, 1.4), M(0x9aa0a8, 0.9, 0.15), 0, 0.53, 0, head);

  const cam = new Group(); cam.position.y = 0.55; head.add(cam);
  const shaft = add(new CylinderGeometry(0.035, 0.035, 2.0, 16), M(0xbfc4cc, 0.95, 0.2), 0, 0, 0, cam);
  const lobes = [], stems = [], guides = [], springs = [], rockers = [];
  const lobeGeo = new SphereGeometry(0.07, 16, 10);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const l = add(lobeGeo, M(0x9aa0a8, 0.9, 0.15), Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0, cam);
    l.rotation.y = a; lobes.push(l);
    const s = add(new CylinderGeometry(0.012, 0.012, 0.5, 10), M(0x3a3f46, 0.9, 0.25), Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.55, cam);
    const g = add(new CylinderGeometry(0.035, 0.035, 0.5, 12), M(0xb87333, 0.8, 0.3), Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.55, cam);
    const sp = add(new TorusGeometry(0.022, 0.005, 8, 16), M(0x1e6fd8, 0.7, 0.4), Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.55, cam);
    sp.rotation.x = Math.PI / 2;
    const r = add(new CylinderGeometry(0.022, 0.022, 0.12, 10), M(0xd8dde6, 0.85, 0.2), Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.67, cam);
    rockers.push(r);
    stems.push(s); guides.push(g); springs.push(sp);
  }
  const saddles = [];
  for (let i = 0; i < 5; i++) saddles.push(add(new CylinderGeometry(0.05, 0.05, 0.06, 12), M(0x555a60, 0.9, 0.2), i * 0.32, 0, 0, cam));

  const pulley = new Group(); pulley.position.set(-0.6, 0.55, 0); head.add(pulley);
  add(new CylinderGeometry(0.14, 0.14, 0.12, 20), M(0xbfc4cc, 0.95, 0.2), 0, 0, 0, pulley);
  add(new CylinderGeometry(0.02, 0.02, 0.12, 8), M(0x9aa0a8, 0.9, 0.15), 0, 0, 0.06, pulley);
  const belt = add(new CylinderGeometry(0.006, 0.006, 0.5, 16), M(0x888888, 0.7, 0.5), -0.6, 0, 0.06, pulley);
  belt.rotation.z = Math.PI / 2;

  let t = 0, auto = true;
  const apply = () => {
    const a = t * Math.PI * 2;
    shaft.rotation.y = a;
    for (let i = 0; i < 4; i++) {
      const a2 = a + i * Math.PI / 2;
      lobes[i].rotation.y = a2;
      const y = 0.55 + Math.sin(a2) * 0.16;
      stems[i].position.y = y;
      springs[i].position.y = y;
      rockers[i].position.y = y;
    }
    pulley.rotation.y = a;
  };
  apply();

  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, v => { t = v * Math.PI / 180; apply(); });
  ui.addToggle('Auto Firing Cycle', true, v => { auto = v; });
  ui.addToggle('Translucent Head Block', false, v => { head.material.opacity = v ? 0.35 : 1; head.material.transparent = v; });
  ui.addButton('Reset View', () => { camera.position.set(3.2, 2.6, 4.4); controls.target.set(0, 0.5, 0); controls.update(); });

  return { update(dt, elapsed) { if (auto) { t = (elapsed * 0.02 + 0.5) % 6.283; apply(); } } };
}