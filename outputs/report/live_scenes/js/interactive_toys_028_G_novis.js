export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { CylinderGeometry, ConeGeometry, MeshStandardMaterial, Mesh, Group, Color, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, r = 0.4, mt = 0.6) => new MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const gun = M(0x3a3f45, 0.5, 0.8), copper = M(0xb07a3a, 0.35, 0.95), white = M(0xf2f2f2, 0.9, 0.05), obs = M(0x0a0a0e, 0.15, 0.95);
  const rimMat = new MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.3 });

  scene.background = new Color(0x14161c);
  const root = new Group(); scene.add(root);
  const dish = new Group(); root.add(dish);

  // Electromagnet pedestal (grounded)
  const base = add(new CylinderGeometry(0.22, 0.26, 0.16, 24), gun, 0, 0.08, 0, root);
  add(new CylinderGeometry(0.24, 0.24, 0.06, 24), copper, 0, 0.23, 0, root).rotation.x = Math.PI / 2;
  add(new CylinderGeometry(0.25, 0.25, 0.02, 24), copper, 0, 0.27, 0, root).rotation.x = Math.PI / 2;
  add(new CylinderGeometry(0.26, 0.26, 0.01, 24), copper, 0, 0.285, 0, root).rotation.x = Math.PI / 2;

  // Analog gauge dial (front)
  const dial = new Group(); dial.position.set(0, 0.32, 0.05); dish.add(dial);
  add(new CylinderGeometry(0.09, 0.09, 0.06, 32), M(0x1a1a1a, 0.4, 0.9), 0, 0, 0, dial);
  add(new CylinderGeometry(0.095, 0.095, 0.005, 32), M(0x2a2a2a, 0.3, 0.95), 0, 0.035, 0, dial);
  const needle = add(new CylinderGeometry(0.012, 0.012, 0.18, 6), M(0xffb040, 0.3, 0.9), 0, 0.06, 0, dial);
  needle.rotation.z = Math.PI / 2;

  // Porcelain dish seated on pedestal
  add(new CylinderGeometry(0.34, 0.34, 0.035, 32), white, 0, 0.35, 0, dish);
  add(new CylinderGeometry(0.36, 0.36, 0.005, 32), copper, 0, 0.39, 0, dish);

  // Ferrofluid + concentric radial spikes
  const spikes = new Group(); dish.add(spikes);
  const spikeGeo = new BufferGeometry();
  const N = 16, R = 0.32, H = 0.06;
  const verts = [];
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2;
    for (let k = 0; k < 6; k++) {
      const r = (k + 1) / 6 * R;
      verts.push(r * Math.cos(a), r * Math.sin(a), 0);
    }
  }
  spikeGeo.setAttribute('position', new Float32BufferAttribute(verts, 3));
  const spikeMat = new MeshStandardMaterial({ color: obs.color, roughness: obs.roughness, metalness: obs.metalness, flatShading: true });
  const spike = new Mesh(spikeGeo, spikeMat); spike.scale.set(1, 1, 1); spikes.add(spike);

  // Rim LEDs
  const leds = new Group(); dish.add(leds);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    add(new SphereGeometry(0.012, 8, 6), rimMat, Math.cos(a) * 0.34, 0.35, Math.sin(a) * 0.34, leds);
  }

  // Lights
  scene.add(new THREE.HemisphereLight(0x8899bb, 0x221122, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(1.2, 2.2, 1.4); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); scene.add(key);
  const rim = new THREE.DirectionalLight(0x88aaff, 0.9); rim.position.set(-1.4, 1.0, -1.2); scene.add(rim);

  camera.position.set(1.6, 1.4, 1.8); camera.lookAt(0, 0.25, 0);
  controls.target.set(0, 0.25, 0); controls.update();

  let I = 6.5, pulse = true, hue = 200;
  const apply = () => {
    const h = I / 10, s = 0.7, l = 0.25 + h * 0.4;
    obs.color.setHSL(h, s, l); spikeMat.color.setHSL(h, s, l);
    rimMat.emissive.setHSL(h, s, l * 0.6);
    needle.rotation.z = h * 0.6;
    leds.children.forEach((l, i) => { const a = i / 16 * Math.PI * 2; l.position.set(Math.cos(a) * 0.34, 0.35, Math.sin(a) * 0.34); });
  };
  ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, v => { I = v; apply(); });
  ui.addSlider('Rim Light Hue', 0, 360, 200, 15, v => { hue = v; apply(); });
  ui.addToggle('Magnetic Pulse Mode', true, v => { pulse = v; });
  apply();

  return { update(dt, t) { if (pulse) { const a = t * 3; spikes.rotation.y = a * 0.05; } } };
}