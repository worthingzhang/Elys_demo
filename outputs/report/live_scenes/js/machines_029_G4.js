export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, e = 0, ei = 0, mt = 0.9, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: ei, metalness: mt, roughness: r });
  const brass = M(0xb8860b, 0x221100, 1.2, 0.95, 0.25);
  const mah = M(0x3a1f0d, 0, 0, 0.1, 0.6);
  const glass = M(0xffe0b0, 0xffd9a0, 3, 0.3, 0.15);
  const earth = M(0x2f5f8f, 0, 0, 0.1, 0.5);
  const mars = M(0x9c3a2a, 0, 0, 0.1, 0.5);
  const sat = M(0x8a5a2b, 0, 0, 0.1, 0.5);
  const moon = M(0xd8dde6, 0, 0, 0.1, 0.5);

  scene.background = new THREE.Color(0x0a0a10);
  scene.add(new THREE.HemisphereLight(0xffd9a0, 0x141418, 0.7));
  const key = new THREE.DirectionalLight(0xffe0b0, 1.6);
  key.position.set(3, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  scene.add(key);

  const orrery = new THREE.Group(); scene.add(orrery);
  const deck = add(new THREE.CylinderGeometry(1.1, 1.1, 0.18, 24), mah, 0, 0.09, 0, orrery);
  deck.rotation.x = -Math.PI / 2;
  const bez = add(new THREE.TorusGeometry(1.05, 0.05, 12, 48), brass, 0, 0.19, 0, orrery);
  bez.rotation.x = -Math.PI / 2;

  const col = new THREE.Group(); col.position.y = 0.19; orrery.add(col);
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 16), brass, 0, 0.8, 0, col);
  const hub = add(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 24), brass, 0, 0.9, 0, col);
  hub.rotation.x = -Math.PI / 2;
  const sun = add(new THREE.SphereGeometry(0.16, 32, 32), glass, 0, 1.3, 0, col);
  sun.userData = { lamp: true };
  const sunLight = new THREE.PointLight(0xffd9a0, 3, 6); sunLight.position.set(0, 1.3, 0); scene.add(sunLight);

  const gears = [];
  for (let i = 0; i < 4; i++) {
    const g = add(new THREE.TorusGeometry(0.22 + i * 0.03, 0.035, 10, 24), brass, 0, 0.9 + i * 0.05, 0, col);
    g.rotation.x = -Math.PI / 2; gears.push(g);
  }

  const arms = [];
  const r = [0.7, 1.1, 1.5, 1.9];
  const h = [0.35, 0.45, 0.55, 0.65];
  const mat = [brass, brass, brass, brass];
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Group(); a.position.y = h[i]; orrery.add(a);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 12), mat[i], 0, 0, 0, a);
    const riser = add(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), brass, 0, 0.45, 0, a);
    riser.rotation.x = -Math.PI / 2;
    const p = add(new THREE.SphereGeometry(0.07, 20, 20), mat[i], r[i], 0, 0, a);
    p.position.y = 0.45;
    if (i === 3) {
      const ring = add(new THREE.RingGeometry(0.26, 0.14, 24), M(0x8a5a2b, 0, 0, 0.1, 0.5), r[i], 0, 0.06, a);
      ring.rotation.x = -Math.PI / 2; ring.rotation.z = 0.35;
    }
    arms.push({ arm: a, p, r: r[i], h: h[i] });
  }

  const earthArm = arms[1];
  const moon = add(new THREE.SphereGeometry(0.035, 16, 16), moon, 0, 0.45, 0, earthArm.arm);
  moon.position.y = 0.45;

  camera.position.set(3.2, 2.6, 3.6); camera.lookAt(0, 0.9, 0);
  controls.target.set(0, 0.9, 0); controls.update();

  let t = 0, run = true;
  const apply = () => {
    t += dt;
    arms.forEach((a, i) => {
      a.arm.rotation.y = t * (0.01 + i * 0.005);
      a.p.position.x = Math.cos(t * (0.01 + i * 0.005)) * a.r;
      a.p.position.z = Math.sin(t * (0.01 + i * 0.005)) * a.r;
      moon.position.x = Math.cos(t * 0.06) * 0.035;
      moon.position.z = Math.sin(t * 0.06) * 0.035;
    });
  };
  ui.addSlider('Orbital Epoch', 0, 720, 90, 10, v => { t = v * 0.01; apply(); });
  ui.addToggle('Solar Core Lamp', true, v => { sunLight.intensity = v ? 3 : 0.1; sun.visible = v; });
  ui.addToggle('Continuous Motion', true, v => { run = v; });
  ui.addButton('Reset View', () => { camera.position.set(3.2, 2.6, 3.6); controls.target.set(0, 0.9, 0); controls.update(); });

  return { update(dt) { if (run) apply(); } };
}