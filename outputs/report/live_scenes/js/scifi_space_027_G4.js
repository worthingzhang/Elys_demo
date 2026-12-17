export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, TorusGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const geo = (g, w, h, d) => new BoxGeometry(w, h, d);
  const cyl = (r, h, seg) => new CylinderGeometry(r, r, h, seg);
  const tor = (r, t, seg) => new TorusGeometry(r, t, seg, 8);
  const mat = (c, r, mt) => new MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const con = mat(0xb08d68, 0.95, 0.15); // concrete
  const gun = mat(0x6b727d, 0.5, 0.9); // gunmetal
  const steel = mat(0x9aa0a6, 0.6, 0.95);
  const copper = mat(0xc9a02a, 0.35, 0.85);
  const cyan = mat(0x18e0ff, 0.15, 0.9);
  const glow = new THREE.PointLight(0x18e0ff, 0.9, 40);
  const cyanMat = new THREE.MeshStandardMaterial({ color: 0x18e0ff, emissive: 0x18e0ff, emissiveIntensity: 1.2, roughness: 0.35, metalness: 0.9 });
  const cyanMat2 = new THREE.MeshStandardMaterial({ color: 0x0a7fff, emissive: 0x0a7fff, emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.95 });

  scene.background = new THREE.Color(0x1a2030);
  scene.add(glow);
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x2a2a2a, 0.7));

  const bunker = new Group(); scene.add(bunker);
  add(geo(16, 3.2, 16), con, 0, 1.6, 0, bunker);
  add(geo(14, 0.5, 14), con, 0, 3.35, 0, bunker);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    add(geo(0.5, 2.6, 0.5), con, Math.cos(a) * 7.2, 1.6, Math.sin(a) * 7.2, bunker);
  }
  add(geo(14, 0.3, 14), steel, 0, 3.7, 0, bunker);
  add(geo(14, 0.2, 14), steel, 0, 3.9, 0, bunker);
  add(geo(14, 0.15, 14), steel, 0, 4.05, 0, bunker);
  add(geo(14, 0.1, 14), steel, 0, 4.15, 0, bunker);

  const turret = new Group(); turret.position.set(0, 3.7, 0); bunker.add(turret);
  add(geo(6, 2.2, 6), gun, 0, 1.1, 0, turret);
  add(geo(5.2, 1.6, 5.2), gun, 0, 2.2, 0, turret);
  add(geo(5.6, 0.3, 5.6), steel, 0, 3.5, 0, turret);
  const axle = new Group(); axle.position.set(0, 3.5, 0); turret.add(axle);
  add(cyl(0.5, 2.6, 16), steel, 0, 0, 0, axle);
  add(cyl(0.35, 0.5, 16), steel, 0, 1.3, 0, axle);
  const coils = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 0.62;
    const c = add(cyl(0.12, 1.6, 8), copper, Math.cos(a) * 2.6, 1.1, Math.sin(a) * 2.6, turret);
    c.rotation.y = -a;
    coils.push(c);
  }
  const rails = [];
  for (let i = 0; i < 2; i++) {
    const r = add(cyl(0.18, 4.2, 8), copper, (i - 0.5) * 3.2, 2.1, 0, turret);
    r.rotation.y = -0.35;
    rails.push(r);
  }
  const busbars = [];
  for (let i = 0; i < 2; i++) {
    const b = add(cyl(0.06, 0.12, 8), copper, (i - 0.5) * 3.2, 2.5, 0, turret);
    b.rotation.y = -0.35;
    busbars.push(b);
  }
  const muzzle = add(new THREE.SphereGeometry(0.22, 12, 12), cyanMat2, 3.2, 2.1, 0, turret);
  const plasma = add(new THREE.SphereGeometry(0.14, 10, 10), cyanMat2, -3.2, 2.1, 0, turret);

  const caps = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const c = add(cyl(0.55, 1.6, 10), copper, Math.cos(a) * 5.5, 4.4, Math.sin(a) * 5.5, turret);
    c.rotation.y = -a;
    caps.push(c);
  }
  const dampers = [];
  for (let i = 0; i < 2; i++) {
    const d = add(cyl(0.35, 1.2, 10), copper, (i - 0.5) * 4.2, 4.4, 0, turret);
    d.rotation.y = -0.35;
    dampers.push(d);
  }

  camera.position.set(14, 9, 16);
  camera.lookAt(0, 3, 0);
  controls.target.set(0, 3, 0);
  controls.update();

  let az = 25, el = 28, charge = 75;
  const apply = () => {
    turret.rotation.y = az * MathUtils.DEG2RAD;
    muzzle.scale.y = Math.sin(el * MathUtils.DEG2RAD) * 0.6;
    plasma.scale.y = Math.sin(el * MathUtils.DEG2RAD) * 0.6;
    const k = charge / 100;
    coils.forEach((c, i) => { c.material.emissiveIntensity = 0.1 + k * 0.9; c.material.emissive.setHex(0x18e0ff); });
    muzzle.material.emissiveIntensity = 0.6 + k * 0.4;
    plasma.material.emissiveIntensity = 0.6 + k * 0.4;
    muzzle.material.emissive.setHex(0x18e0ff);
    plasma.material.emissive.setHex(0x18e0ff);
    glow.intensity = 0.9 + k * 0.6;
  };
  apply();

  ui.addSlider('Turret Azimuth', -135, 135, 25, 5, v => { az = v; apply(); });
  ui.addSlider('Barrel Elevation', 5, 65, 28, 3, v => { el = v; apply(); });
  ui.addSlider('Capacitor Charge', 0, 100, 75, 5, v => { charge = v; apply(); });
  ui.addToggle('Plasma Arc', true, v => { muzzle.visible = v; plasma.visible = v; });
  ui.addButton('Reset View', () => { camera.position.set(14, 9, 16); controls.target.set(0, 3, 0); controls.update(); });

  return { update() {} };
}