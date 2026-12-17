export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, ConeGeometry, PlaneGeometry, MeshStandardMaterial, Mesh, Group, Color, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const mat = (c, r = 0.35, mt = 0.6) => new MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const crimson = mat(0xd21f32, 0.3, 0.9), chrome = mat(0xd8dde0, 0.25, 0.95), steel = mat(0x9aa0a6, 0.4, 0.85), yellow = mat(0xf2c21a, 0.35, 0.7);
  const ground = add(new PlaneGeometry(120, 120), mat(0x2b2f33, 0.95, 0), 0, 0, 0, scene);
  ground.rotation.x = -MathUtils.PI / 2; ground.userData.isGround = true;
  const truck = new Group(); scene.add(truck);
  const tireGeo = new CylinderGeometry(0.45, 0.45, 0.35, 12);
  const wheelGeo = new CylinderGeometry(0.55, 0.55, 0.06, 12);
  const rimGeo = new CylinderGeometry(0.5, 0.5, 0.06, 12);
  const cab = new Group(); cab.position.y = 1.6; truck.add(cab);
  add(geo(3.2, 2.2, 2.4), crimson, 0, 0, 0, cab);
  add(geo(3.0, 1.6, 2.0), chrome, 0, 1.1, 0, cab);
  add(geo(0.9, 1.1, 0.5), steel, -1.3, 1.6, 0, cab);
  add(geo(0.9, 1.1, 0.5), steel, 1.3, 1.6, 0, cab);
  add(geo(0.5, 0.5, 0.5), crimson, 0, 2.5, 0, cab);
  add(geo(0.5, 0.5, 0.5), crimson, 0, 2.5, 1.6, cab);
  const lightbar = add(new BoxGeometry(1.6, 0.12, 0.12), mat(0x222222, 0.5, 0.1), 0, 2.7, 0, cab);
  const glow = new THREE.PointLight(0xff2233, 1.2, 12); glow.position.set(0, 2.7, 0); cab.add(glow);
  const outriggers = [];
  for (let i = -1; i <= 2; i++) {
    const o = new Group(); o.position.set(i * 2.2, 0, 0); truck.add(o);
    add(new CylinderGeometry(0.12, 0.12, 1.6, 8), steel, 0, 0.8, 0, o);
    add(new CylinderGeometry(0.12, 0.12, 1.6, 8), steel, 0, 0.8, 1.6, o);
    add(new CylinderGeometry(2.2, 2.2, 0.25, 12), yellow, 0, 1.9, 0, o);
    add(new CylinderGeometry(2.2, 2.2, 0.25, 12), yellow, 0, 1.9, 1.6, o);
    add(new CylinderGeometry(0.5, 0.5, 0.5), crimson, 0, 0.1, 0, o);
    add(new CylinderGeometry(0.5, 0.5, 0.5), crimson, 0, 0.1, 1.6, o);
    outriggers.push(o);
  }
  const pedestal = new Group(); pedestal.position.y = 2.2; truck.add(pedestal);
  add(new CylinderGeometry(1.4, 1.4, 0.5, 16), chrome, 0, 0.25, 0, pedestal);
  add(new CylinderGeometry(0.35, 0.35, 1.6, 12), steel, 0, 0.9, 0, pedestal);
  const boom = new Group(); boom.position.y = 2.2; truck.add(boom);
  const stages = [];
  for (let i = 0; i < 3; i++) {
    const s = new Group(); s.position.y = 0.5; boom.add(s);
    add(new CylinderGeometry(0.16 + i * 0.06, 0.16 + i * 0.06, 1.6 + i * 0.2, 12), steel, 0, 0, 0, s);
    add(new CylinderGeometry(0.16 + i * 0.06, 0.16 + i * 0.06, 1.6 + i * 0.2, 12), steel, 0, 0, 1.6 + i * 0.2, s);
    stages.push(s);
  }
  const basket = new Group(); basket.position.y = 1.6; boom.add(basket);
  add(new CylinderGeometry(1.2, 1.2, 0.15, 12), steel, 0, 0, 0, basket);
  add(new BoxGeometry(1.4, 0.1, 1.4), steel, 0, 0.15, 0, basket);
  for (let i = -0.5; i <= 0.5; i++) add(new BoxGeometry(0.06, 0.06, 1.5), steel, i, 0.15, 0, basket);
  add(new CylinderGeometry(0.12, 0.12, 0.5, 10), steel, 0, 0.35, 0, basket);
  const monitor = add(new CylinderGeometry(0.08, 0.08, 0.5, 8), steel, 0, 0.55, 0, basket);
  monitor.rotation.z = MathUtils.PI / 2;
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x332211, 0.9));
  const key = new THREE.SpotLight(0xfff0d0, 2.2, 40, MathUtils.PI / 4, 0.5, 1);
  key.position.set(8, 12, 6); key.target.position.set(-4, 0, 0); scene.add(key); scene.add(key.target);
  camera.position.set(14, 9, 16); camera.lookAt(0, 2, 0); controls.target.set(0, 2, 0); controls.update();
  let e = 34, ext = 55, slew = 20;
  const apply = () => {
    boom.rotation.x = -MathUtils.degToRad(e);
    basket.rotation.x = -boom.rotation.x;
    boom.position.y = 2.2 + Math.sin(MathUtils.degToRad(e)) * 0.5;
    boom.rotation.y = MathUtils.degToRad(slew);
  };
  apply();
  ui.addSlider('Boom Elevation', 5, 72, 34, 3, v => { e = v; apply(); });
  ui.addSlider('Ladder Extension', 0, 100, 55, 5, v => { ext = v; stages.forEach((s, i) => s.scale.y = 1 + v * 0.005 + i * 0.005); });
  ui.addSlider('Turret Slew', -120, 120, 20, 5, v => { slew = v; apply(); });
  ui.addToggle('Lightbar Glow', true, v => { glow.intensity = v ? 1.2 : 0; });
  ui.addButton('Reset View', () => { e = 34; ext = 55; slew = 20; apply(); camera.position.set(14, 9, 16); controls.target.set(0, 2, 0); controls.update(); });
  return { update() {} };
}