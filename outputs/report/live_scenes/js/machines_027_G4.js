export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, MeshStandardMaterial, Mesh, Group, Color, MathUtils } = THREE;
  scene.background = new Color(0x1a1f2e);
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x222233, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(4, 7, 5); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005;
  scene.add(key);
  camera.position.set(4.5, 4.2, 6.5); camera.lookAt(0, 0.6, 0);

  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  };
  const M = (c, mt = 0.9, r = 0.35, e = 0.05) => new MeshStandardMaterial({ color: c, metalness: mt, roughness: r, emissive: e });

  const plinth = new Group(); plinth.userData.isGround = true; scene.add(plinth);
  add(new BoxGeometry(2.2, 0.35, 2.6), M(0x2a2f3a, 0.9, 0.25), 0, 0.175, 0, plinth);
  add(new BoxGeometry(1.9, 0.06, 1.7), M(0x3a3f4a, 0.9, 0.2), 0, 0.33, 0, plinth);

  const head = new Group(); head.position.y = 0.33; scene.add(head);
  add(new BoxGeometry(1.6, 0.5, 1.4), M(0xb8bcc4, 0.95, 0.25), 0, 0.25, 0, head);
  add(new BoxGeometry(1.5, 0.04, 1.3), M(0x2a2f3a, 0.9, 0.2), 0, 0.52, 0, head);

  const cam = new Group(); cam.position.y = 0.52; head.add(cam);
  const shaft = add(new CylinderGeometry(0.055, 0.055, 2.2, 20), M(0x9aa0a8, 0.95, 0.25), 0, 0, 0, cam);
  const saddles = [];
  for (let i = 0; i < 5; i++) {
    const s = add(new CylinderGeometry(0.035, 0.035, 0.12, 12), M(0x555a60, 0.9, 0.25), i * 0.44 - 0.99, 0.11, 0, cam);
    saddles.push(s);
  }
  const lobes = [];
  for (let i = 0; i < 4; i++) {
    const l = add(new SphereGeometry(0.09, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), M(0x8a8f96, 0.9, 0.25), i * 0.44 - 0.99, 0.55, 0, cam);
    l.rotation.y = i * Math.PI / 2; lobes.push(l);
  }
  const stems = [];
  const guides = [];
  const springs = [];
  const rockers = [];
  for (let i = 0; i < 4; i++) {
    const g = add(new CylinderGeometry(0.035, 0.035, 0.5, 12), M(0xb87333, 0.8, 0.35), i * 0.44 - 0.99, 0.95, 0, head);
    guides.push(g);
    const s = add(new CylinderGeometry(0.018, 0.018, 0.5, 10), M(0x3a3f4a, 0.9, 0.2), i * 0.44 - 0.99, 0.95, 0, head);
    stems.push(s);
    const sp = add(new TorusGeometry(0.022, 0.006, 8, 16), M(0x0a5a9a, 0.8, 0.3), i * 0.44 - 0.99, 0.95, 0, head);
    sp.rotation.x = Math.PI / 2; springs.push(sp);
    const r = add(new CylinderGeometry(0.022, 0.022, 0.18, 10), M(0xd8dde4, 0.9, 0.25), i * 0.44 - 0.99, 0.95, 0, head);
    r.rotation.z = Math.PI / 2; rockers.push(r);
  }
  const pulley = add(new CylinderGeometry(0.14, 0.14, 0.22, 24), M(0x9aa0a8, 0.95, 0.25), -1.1, 0.55, 0, cam);
  add(new CylinderGeometry(0.02, 0.02, 0.26, 8), M(0x555a60, 0.9, 0.2), -1.1, 0.62, 0, cam);
  const belt = add(new CylinderGeometry(0.012, 0.012, 0.26, 6), M(0x8a8f96, 0.9, 0.25), -1.1, 0.62, 0, cam);
  add(new CylinderGeometry(0.012, 0.012, 0.26, 6), M(0x8a8f96, 0.9, 0.25), -1.1, 0.62, 0, cam);
  const dial = add(new CylinderGeometry(0.06, 0.06, 0.015, 20), M(0x9aa0a8, 0.95, 0.25), -1.1, 0.55, 0, cam);
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18;
    add(new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], 3)), M(0xffffff, 0.1, 1)), -1.1, 0.55, 0, cam);
  }

  let auto = true, angle = 45;
  const apply = () => {
    const rad = angle * Math.PI / 180;
    shaft.rotation.y = rad;
    pulley.rotation.y = rad;
    dial.rotation.y = rad;
    for (let i = 0; i < 4; i++) {
      const a = rad + i * Math.PI / 2;
      lobes[i].rotation.y = a;
      const y = 0.95 + Math.sin(a) * 0.16;
      stems[i].position.y = y;
      rockers[i].position.y = y;
      rockers[i].rotation.z = -a;
      guides[i].position.y = y;
      springs[i].rotation.x = -a;
    }
  };
  apply();
  ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, v => { angle = v; apply(); });
  ui.addToggle('Auto Firing Cycle', true, v => { auto = v; });
  ui.addToggle('Translucent Head Block', false, v => { head.material.opacity = v ? 0.35 : 1; head.material.transparent = v; });

  if (auto) apply();
  return { update(dt, t) { if (auto) { angle = (angle + dt * 120) % 360; apply(); } } };
}