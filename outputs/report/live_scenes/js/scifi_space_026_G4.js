export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, CylinderGeometry, SphereGeometry, MeshStandardMaterial, Mesh, Group, Color, Vector3, MathUtils } = THREE;
  const add = (geo, mat, x, y, z, parent) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m; };
  const M = (c, o = {}) => new MeshStandardMaterial(Object.assign({ color: c, metalness: 0.6, roughness: 0.4 }, o));

  scene.background = new Color(0x0a1022);
  scene.add(new THREE.HemisphereLight(0x8899ff, 0x112233, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(12, 20, 14); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); scene.add(key);

  const ocean = add(new THREE.PlaneGeometry(1200, 1200), M(0x05101e, { metalness: 0.2, roughness: 0.15, transparent: true, opacity: 0.95 }), 0, 0, 0);
  ocean.rotation.x = -Math.PI / 2; ocean.userData.isGround = true;

  const base = new Group(); base.userData.isGround = true; scene.add(base);
  const oct = add(new BoxGeometry(100, 12, 100), M(0x3a3f46, { metalness: 0.8, roughness: 0.35 }), 0, 6, 0, base);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const arch = new Group(); arch.position.set(Math.cos(a) * 50, 6, Math.sin(a) * 50); base.add(arch);
    add(new CylinderGeometry(5, 5, 10, 12), M(0x8a8f96, { metalness: 0.9, roughness: 0.25 }), 0, 5, 0, arch);
    add(new BoxGeometry(14, 14, 14), M(0x9aa0a8, { metalness: 0.9, roughness: 0.2 }), 0, 14, 0, arch);
    add(new CylinderGeometry(3, 3, 10, 10), M(0xb8bcc4, { metalness: 0.95, roughness: 0.15 }), 0, 5, 0, arch);
  }
  const tether = add(new CylinderGeometry(0.6, 0.6, 120, 16), M(0x00e0ff, { emissive: 0x00c0ff, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.05 }), 0, 66, 0);
  tether.userData.floating = true;

  const climber = new Group(); climber.position.set(0, 66, 0); scene.add(climber);
  add(new BoxGeometry(14, 10, 14), M(0xf2f4f6, { metalness: 0.7, roughness: 0.3 }), 0, 5, 0, climber);
  add(new BoxGeometry(10, 2, 10), M(0xd8c8a0, { metalness: 0.6, roughness: 0.25 }), 0, 12, 0, climber);
  const wingMat = M(0x22ff88, { emissive: 0x11cc66, emissiveIntensity: 0.8, metalness: 0.9, roughness: 0.15 });
  add(new CylinderGeometry(5, 5, 12, 10), wingMat, -7, 6, 0, climber);
  add(new CylinderGeometry(5, 5, 12, 10), wingMat, 7, 6, 0, climber);
  add(new CylinderGeometry(1.2, 1.2, 12, 8), M(0x222222, { metalness: 0.9, roughness: 0.2 }), -7, 12, 0, climber);
  add(new CylinderGeometry(1.2, 1.2, 12, 8), M(0x222222, { metalness: 0.9, roughness: 0.2 }), 7, 12, 0, climber);

  const lasers = [];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const turret = new Group(); turret.position.set(Math.cos(a) * 60, 6, Math.sin(a) * 60); scene.add(turret);
    add(new CylinderGeometry(1.6, 1.6, 6, 10), M(0x105a22, { metalness: 0.9, roughness: 0.25 }), 0, 3, 0, turret);
    add(new SphereGeometry(1.4, 12, 10), M(0x105a22, { metalness: 0.9, roughness: 0.25 }), 0, 6, 0, turret);
    const beam = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x10ff88, transparent: true, opacity: 0.9, linewidth: 2 }), 0);
    beam.position.set(Math.cos(a) * 60, 6, Math.sin(a) * 60); scene.add(beam); lasers.push({ beam, turret });
  }

  camera.position.set(110, 70, 110); camera.lookAt(0, 40, 0); controls.target.set(0, 40, 0); controls.update();

  let alt = 3, power = true, night = false;
  const apply = () => {
    climber.position.y = alt;
    lasers.forEach((l, i) => {
      const a = i * Math.PI / 2;
      l.turret.rotation.x = -Math.PI / 2;
      l.turret.rotation.y = a;
      l.beam.position.set(Math.cos(a) * 60, 6, Math.sin(a) * 60);
      l.beam.rotation.x = -Math.PI / 2;
      l.beam.rotation.y = a;
      l.beam.visible = power;
    });
    scene.background = night ? new Color(0x030510) : new Color(0x0a1022);
    scene.background.needsUpdate = true;
    const lights = scene.children.filter(c => c instanceof THREE.Light);
    lights.forEach(l => l.intensity = night ? 0.3 : 1.4);
    const runways = scene.children.filter(c => c.userData.runway);
    runways.forEach(r => r.visible = night);
    const strobes = scene.children.filter(c => c.userData.strobe);
    strobes.forEach(s => s.visible = night);
  };
  apply();

  ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, v => { alt = v; apply(); });
  ui.addToggle('Power Beaming Lasers', true, v => { power = v; apply(); });
  ui.addToggle('Night Maritime Lights', false, v => { night = v; apply(); });
  ui.addButton('Reset View', () => { camera.position.set(110, 70, 110); controls.target.set(0, 40, 0); controls.update(); });
  return { update() {} };
}