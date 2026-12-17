export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, e = 0, ei = 0, mt = 0.6, r = 0.35) => new THREE.MeshStandardMaterial({ color: c, emissive: e, emissiveIntensity: ei, metalness: mt, roughness: r });
  const brass = M(0xc9a02a, 0x221100, 1.2, 0.95, 0.25);
  const dark = M(0x3a1f10, 0, 0, 0.1, 0.85);
  const glass = M(0xf2e8c0, 0xffd980, 3, 0.2, 0.15);
  const earth = M(0x2f5f8a, 0x336699, 0.5, 0.7, 0.3);
  const mars = M(0x9c3a2a, 0x6a2a1a, 0.5, 0.7, 0.3);
  const mercury = M(0x8a7a55, 0x554422, 0.5, 0.7, 0.3);
  const saturn = M(0x4a6a8a, 0x223344, 0.5, 0.7, 0.3);
  const ring = new THREE.MeshStandardMaterial({ color: 0x88aacc, transparent: true, opacity: 0.75, metalness: 0.9, roughness: 0.35 });

  scene.background = new THREE.Color(0x0a0a10);
  scene.add(new THREE.HemisphereLight(0x8899aa, 0x1a1a22, 0.55));
  const key = new THREE.DirectionalLight(0xffd9a0, 1.6);
  key.position.set(3, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -4; key.shadow.camera.right = 4; key.shadow.camera.top = 4; key.shadow.camera.bottom = -4;
  scene.add(key);
  const sunLight = new THREE.PointLight(0xffcc66, 3, 8); sunLight.position.set(0, 1.5, 0); scene.add(sunLight);

  const plinth = new THREE.Group(); plinth.userData = { isGround: true }; scene.add(plinth);
  add(new THREE.CylinderGeometry(0.9, 1.1, 0.22, 24), dark, 0, 0.11, 0, plinth);
  add(new THREE.CylinderGeometry(0.92, 0.92, 0.16, 24), brass, 0, 0.34, 0, plinth);
  add(new THREE.CylinderGeometry(0.94, 0.94, 0.12, 24), dark, 0, 0.52, 0, plinth);
  add(new THREE.CylinderGeometry(0.96, 0.96, 0.08, 24), brass, 0, 0.66, 0, plinth);
  add(new THREE.TorusGeometry(0.98, 0.035, 12, 48), brass, 0, 0.74, 0, plinth).rotation.x = Math.PI / 2;

  const sun = new THREE.Group(); sun.position.y = 1.5; scene.add(sun);
  add(new THREE.SphereGeometry(0.22, 24, 24), glass, 0, 0, 0, sun);
  add(new THREE.SphereGeometry(0.16, 20, 20), brass, 0, 0, 0, sun).scale.set(0.9, 0.9, 0.9);

  const gears = new THREE.Group(); gears.position.y = 0.74; scene.add(gears);
  const gearR = 0.38, gearH = 0.06;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    add(new THREE.TorusGeometry(gearR, 0.035, 12, 48), brass, Math.cos(a) * gearR, Math.sin(a) * gearR, 0, gears).rotation.x = Math.PI / 2;
  }

  const arms = [], planets = [], moons = [];
  const r = [0.6, 0.9, 1.2, 1.5], h = [0.3, 0.4, 0.5, 0.6];
  const colors = [mercury, earth, mars, saturn];
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.position.y = h[i]; scene.add(arm);
    add(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 12), brass, 0, 0.55, 0, arm);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 12), brass, 0, 1.12, 0, arm);
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), brass, 0, 1.16, 0, arm);
    const p = new THREE.Group(); p.position.y = 1.16; arm.add(p);
    add(new THREE.SphereGeometry(0.06, 16, 16), colors[i], 0, 0, 0, p);
    if (i === 1) {
      const moon = new THREE.Group(); moon.position.set(0.14, 0, 0); p.add(moon);
      add(new THREE.SphereGeometry(0.03, 12, 12), M(0x8899aa, 0x556677, 0.5, 0.7, 0.3), 0, 0, 0, moon);
    }
    if (i === 3) {
      add(new THREE.SphereGeometry(0.14, 20, 20), saturn, 0, 0, 0, p);
      const ringM = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.22, 24), ring);
      ringM.rotation.x = Math.PI / 2; ringM.rotation.z = 0.35; p.add(ringM);
    }
    arms.push(arm); planets.push(p);
  }

  let t = 0, run = true;
  const apply = () => {
    t += dt;
    arms.forEach((a, i) => { a.rotation.y = t * (0.01 + i * 0.005); });
    if (i === 1) moons[0].rotation.y = t * 0.6;
    if (i === 3) { planets[3].rotation.y = t * 0.025; ringM.rotation.z = 0.35 + t * 0.01; }
  };
  const update = (dt) => { if (run) apply(); };

  camera.position.set(3.2, 2.6, 3.4); camera.lookAt(0, 1.2, 0);
  controls.target.set(0, 1.2, 0); controls.update();

  ui.addSlider('Orbital Epoch', 0, 720, 90, 10, v => { t = v * 0.01; });
  ui.addToggle('Solar Core Lamp', true, v => { sunLight.intensity = v ? 3 : 0.1; glass.emissiveIntensity = v ? 3 : 0; });
  ui.addToggle('Continuous Motion', true, v => { run = v; });
  ui.addButton('Reset View', () => { camera.position.set(3.2, 2.6, 3.4); controls.target.set(0, 1.2, 0); controls.update(); });

  return { update };
}