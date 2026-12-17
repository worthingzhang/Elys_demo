export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color, Vector3, Math } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, o = {}) => new MeshStandardMaterial(Object.assign({ color: c, metalness: 0.6, roughness: 0.4 }, o));
  const ocean = add(new PlaneGeometry(1000, 1000), M(0x0a1a2a, { metalness: 0.9, roughness: 0.15, transparent: true, opacity: 0.95 }), 0, 0, 0);
  ocean.rotation.x = -Math.PI / 2; ocean.userData.isGround = true;

  const terminal = new Group(); scene.add(terminal);
  const concrete = M(0x3a3f45), titanium = M(0xb8bcc4), steel = M(0x2b2f35, { metalness: 0.95, roughness: 0.25 });
  const cyan = M(0x00e5ff, { emissive: 0x00e5ff, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.15 });
  const white = M(0xf2f4f6), gold = M(0xd8b030), emerald = M(0x1f9e4f, { emissive: 0x1f9e4f, emissiveIntensity: 1.0 });

  // Octagonal stepped plinth
  const base = new Group(); base.position.y = 0; terminal.add(base);
  add(new BoxGeometry(120, 12, 120), concrete, 0, 6, 0, base);
  add(new BoxGeometry(100, 10, 100), titanium, 0, 11, 0, base);
  add(new BoxGeometry(80, 8, 80), steel, 0, 19, 0, base);

  // Four buttress arches at 90° symmetry
  const arches = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const arch = new Group(); arch.position.set(Math.cos(a) * 40, 19, Math.sin(a) * 40); terminal.add(arch);
    add(new CylinderGeometry(3.5, 3.5, 100, 12), steel, 0, 50, 0, arch).rotation.z = -a;
    add(new BoxGeometry(10, 10, 10), titanium, 0, 55, 0, arch).rotation.z = -a;
    arches.push(arch);
  }

  // Vertical cyan tether ribbon along Y axis
  const tether = new Group(); tether.position.y = 19; terminal.add(tether);
  add(new BoxGeometry(0.6, 100, 0.6), cyan, 0, 50, 0, tether);

  // Climber carriage with wings and roller clamps
  const climber = new Group(); climber.position.y = 3.0; terminal.add(climber);
  add(new BoxGeometry(6, 4, 6), white, 0, 2, 0, climber);
  add(new BoxGeometry(6, 0.6, 0.6), gold, 0, 4.3, 0, climber);
  add(new CylinderGeometry(1.6, 1.6, 0.4, 16), steel, -2.2, 0.2, 0, climber);
  add(new CylinderGeometry(1.6, 1.6, 0.4, 16), steel, 2.2, 0.2, 0, climber);
  const wings = [];
  for (let i = 0; i < 2; i++) {
    const w = add(new CylinderGeometry(2.2, 2.2, 0.3, 16), emerald, -i * 3.5, 0.15, 0, climber);
    w.rotation.z = i * Math.PI / 2;
    wings.push(w);
  }
  const discs = [];
  for (let i = 0; i < 2; i++) {
    const d = add(new SphereGeometry(0.9, 12, 8), white, -i * 3.5, 0.15, 0, climber);
    d.rotation.z = i * Math.PI / 2;
    discs.push(d);
  }

  // Corner laser turrets + beams
  const turrets = [], beams = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const t = new Group(); t.position.set(Math.cos(a) * 40, 19, Math.sin(a) * 40); terminal.add(t);
    add(new CylinderGeometry(1.2, 1.2, 3, 10), emerald, 0, 1.5, 0, t);
    add(new SphereGeometry(0.5, 8, 6), white, 0, 3.5, 0, t);
    turrets.push(t);
    const b = new Group(); b.position.set(Math.cos(a) * 40, 19, Math.sin(a) * 40); b.rotation.z = -a; scene.add(b);
    beams.push(b);
  }

  // Lights
  scene.background = new Color(0x1a2a4a);
  scene.add(new THREE.HemisphereLight(0x88aaff, 0x101824, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(60, 80, 40); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); scene.add(key);

  camera.position.set(110, 70, 110); camera.lookAt(0, 30, 0); controls.target.set(0, 30, 0); controls.update();

  // UI
  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, (v) => { climber.position.y = v; });
  ui.addToggle('Power Beaming Lasers', true, (on) => {
    beams.forEach((b, i) => { b.visible = on; turrets[i].children[1].material.emissiveIntensity = on ? 1.0 : 0.1; });
  });
  ui.addToggle('Night Maritime Lights', false, (on) => {
    scene.background.set(on ? 0x050a14 : 0x1a2a4a);
    key.intensity = on ? 0.3 : 1.4;
    ocean.material.emissiveIntensity = on ? 0.6 : 0.1;
    tether.children[0].material.emissiveIntensity = on ? 1.6 : 1.2;
  });

  return { update() {} };
}