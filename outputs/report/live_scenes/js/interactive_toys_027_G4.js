export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.6, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const crimson = 0xd22f27, cream = 0xf9e6c3, walnut = 0x5a3a22, brass = 0xc9a027, chrome = 0xd8dde2;

  const box = new THREE.Group(); scene.add(box);
  const panel = new THREE.BoxGeometry(1, 0.12, 0.7);
  const pMat = M(cream, 0.55), cMat = M(crimson, 0.55);
  for (let i = 0; i < 2; i++) {
    add(panel, i ? cMat : pMat, 0, 0.5 + i * 0.66, 0.35, box);
    add(panel, i ? cMat : pMat, 0, 0.5 + i * 0.66, -0.35, box);
  }
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(walnut, 0.5), 0, 0.55, 0, box);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(walnut, 0.5), 0, 0.55, 0, box);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.66), M(walnut, 0.5), -0.45, 0.45, 0, box);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.66), M(walnut, 0.5), 0.45, 0.45, 0, box);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(walnut, 0.5), 0, 0.9, 0, box);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(walnut, 0.5), 0, -0.9, 0, box);

  const lid = new THREE.Group(); lid.position.set(0, 0.9, 0); box.add(lid);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(cream, 0.5), 0, 0, 0, lid);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(cream, 0.5), 0, 0, 0, lid);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.66), M(walnut, 0.5), -0.45, 0, 0, lid);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.66), M(walnut, 0.5), 0.45, 0, 0, lid);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(walnut, 0.5), 0, 0.9, 0, lid);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(walnut, 0.5), 0, -0.9, 0, lid);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(brass, 0.3), 0, 0.45, 0, lid);
  add(new THREE.BoxGeometry(0.9, 0.06, 0.66), M(brass, 0.3), 0, -0.45, 0, lid);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.66), M(brass, 0.3), -0.45, 0, 0, lid);
  add(new THREE.BoxGeometry(0.06, 0.9, 0.66), M(brass, 0.3), 0.45, 0, 0, lid);

  const spring = new THREE.Group(); spring.position.set(0, 0.45, 0); box.add(spring);
  const helix = new THREE.TorusGeometry(0.07, 0.012, 8, 16, Math.PI * 2);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const s = add(helix, chrome, 0, 0, 0, spring);
    s.rotation.x = a;
    s.rotation.z = Math.PI / 2;
  }
  const head = new THREE.Group(); head.position.set(0, 0.95, 0); spring.add(head);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), M(cream, 0.5), 0, 0, 0, head);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M(brass, 0.3), 0, 0.06, 0, head);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M(brass, 0.3), 0, -0.06, 0, head);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M(brass, 0.3), 0.06, 0, 0, head);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M(brass, 0.3), -0.06, 0, 0, head);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M(brass, 0.3), 0, 0.12, 0, head);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 12), M(brass, 0.3), 0, -0.12, 0, head);

  const crank = new THREE.Group(); crank.position.set(0.45, 0.45, 0); box.add(crank);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), brass, 0, 0, 0, crank);
  add(new THREE.SphereGeometry(0.05, 10, 10), M(cream, 0.5), 0, 0.06, 0, crank);

  scene.background = new THREE.Color(0xffe6c9);
  scene.add(new THREE.HemisphereLight(0xfff2d8, 0x6b4a2f, 0.9));
  const key = new THREE.DirectionalLight(0xfff0c0, 1.6);
  key.position.set(1.6, 2.4, 1.8); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -2; key.shadow.camera.right = 2; key.shadow.camera.top = 2; key.shadow.camera.bottom = -2;
  scene.add(key);

  camera.position.set(1.6, 1.4, 1.8); camera.lookAt(0, 0.5, 0);
  controls.target.set(0, 0.5, 0); controls.update();

  let lift = 80, turn = 40, snap = true;
  const apply = () => {
    lid.rotation.x = snap ? 0 : -Math.PI / 2 + lift * 0.005;
    spring.position.y = 0.45 + lift * 0.003;
    head.position.y = 0.95 + lift * 0.003;
    crank.rotation.z = turn * 0.017;
    head.rotation.x = turn * 0.005;
    head.rotation.y = turn * 0.003;
  };
  apply();

  ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, v => { lift = v; apply(); });
  ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, v => { turn = v; apply(); });
  ui.addButton('Snap Closed / Pop Up!', () => { snap = !snap; apply(); });
  return { update() {} };
}