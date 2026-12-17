export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.6, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const crimson = 0xd21f3c, cream = 0xf8efe0, walnut = 0x5a3a22, brass = 0xc9a027, chrome = 0xbfd8e8;

  scene.background = new THREE.Color(0xffe6cc);
  scene.add(new THREE.HemisphereLight(0xffd9b0, 0x3a2a18, 0.9));
  const key = new THREE.DirectionalLight(0xfff2d0, 1.6);
  key.position.set(2, 4, 3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -2; key.shadow.camera.right = 2; key.shadow.camera.top = 2; key.shadow.camera.bottom = -2;
  scene.add(key);

  const box = new THREE.Group(); scene.add(box);
  const W = 1.2, H = 0.9, D = 0.7;
  add(new THREE.BoxGeometry(W, H, D), M(cream, 0.45), 0, H / 2, 0, box);
  const trim = new THREE.Group(); trim.position.y = H / 2; box.add(trim);
  add(new THREE.BoxGeometry(W, 0.06, D), M(walnut, 0.5), 0, 0.03, 0, trim);
  add(new THREE.BoxGeometry(W - 0.06, 0.06, D - 0.06), M(walnut, 0.5), 0, 0.03, 0, trim);
  add(new THREE.BoxGeometry(W - 0.06, 0.06, 0.06), M(walnut, 0.5), 0, 0.03, D / 2 - 0.03, trim);
  add(new THREE.BoxGeometry(0.06, 0.06, D - 0.06), M(walnut, 0.5), W / 2 - 0.03, 0.03, 0, trim);
  for (let i = 0; i < 3; i++) {
    const y = H / 2 - 0.06 - i * 0.12;
    add(new THREE.BoxGeometry(W - 0.12, 0.06, D - 0.12), M(i % 2 ? crimson : cream, 0.45), 0, y, 0, box);
  }
  add(new THREE.BoxGeometry(W - 0.12, 0.06, 0.06), M(cream, 0.45), 0, H / 2 - 0.06, D / 2 - 0.03, box);
  add(new THREE.BoxGeometry(0.06, 0.06, D - 0.12), M(cream, 0.45), W / 2 - 0.03, H / 2 - 0.06, 0, box);

  const lid = new THREE.Group(); lid.position.y = H; box.add(lid);
  add(new THREE.BoxGeometry(W - 0.12, 0.06, D - 0.12), M(cream, 0.45), 0, 0.03, 0, lid);
  add(new THREE.BoxGeometry(W - 0.12, 0.06, 0.06), M(cream, 0.45), 0, 0.03, D / 2 - 0.03, lid);
  add(new THREE.BoxGeometry(0.06, 0.06, D - 0.12), M(cream, 0.45), W / 2 - 0.03, 0.03, 0, lid);
  for (let i = 0; i < 3; i++) {
    const y = -0.06 - i * 0.12;
    add(new THREE.BoxGeometry(W - 0.12, 0.06, 0.06), M(i % 2 ? crimson : cream, 0.45), 0, y, D / 2 - 0.03, lid);
  }
  add(new THREE.BoxGeometry(W - 0.12, 0.06, 0.06), M(brass, 0.35, 0.9), 0, 0.03, D / 2 - 0.03, lid);
  add(new THREE.BoxGeometry(W - 0.12, 0.06, 0.06), M(brass, 0.35, 0.9), 0, 0.03, D / 2 + 0.03, lid);
  add(new THREE.BoxGeometry(0.06, 0.06, D - 0.12), M(brass, 0.35, 0.9), W / 2 - 0.03, 0.03, 0, lid);

  const spring = new THREE.Group(); spring.position.y = H / 2; box.add(spring);
  const coil = add(new THREE.TorusGeometry(0.035, 0.012, 8, 16), M(chrome, 0.25, 0.9), 0, 0, 0, spring);
  coil.rotation.x = Math.PI / 2;
  const head = new THREE.Group(); head.position.y = 0.55; spring.add(head);
  add(new THREE.SphereGeometry(0.16, 16, 16), M(0xff6a24, 0.35), 0, 0, 0, head);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 16), M(0xffd9a0, 0.4), 0, 0.03, 0, head);
  add(new THREE.ConeGeometry(0.14, 0.16, 8), M(0xffb347, 0.35), 0, 0.12, 0, head);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), M(0xffb347, 0.35), 0.07, 0.15, 0, head);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), M(0xffb347, 0.35), -0.07, 0.15, 0, head);

  const crank = new THREE.Group(); crank.position.set(W / 2, H / 2, D / 2); box.add(crank);
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.35, 12), M(brass, 0.35, 0.9), 0, 0, 0, crank);
  add(new THREE.SphereGeometry(0.05, 12, 12), M(0xcc2222, 0.4), 0, 0.175, 0, crank);

  const pop = ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, (v) => {
    const t = v / 100;
    lid.rotation.x = -Math.PI / 2 * t;
    spring.scale.y = 1 + t * 1.6;
    head.position.y = 0.55 + t * 0.35;
  });
  const turn = ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, (v) => {
    const a = v * Math.PI / 180;
    crank.rotation.z = a;
    head.rotation.x = -a * 0.4;
    head.rotation.y = a * 0.25;
  });
  const snap = ui.addButton('Snap Closed / Pop Up!', () => {
    const t = pop.value / 100;
    pop.value = t > 0.5 ? 0 : 100;
    turn.value = 0;
  });

  camera.position.set(1.8, 1.4, 2.2); camera.lookAt(0, 0.5, 0);
  controls.target.set(0, 0.5, 0); controls.update();
}