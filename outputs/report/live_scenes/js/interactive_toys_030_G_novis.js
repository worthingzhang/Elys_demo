export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const { BoxGeometry, SphereGeometry, CylinderGeometry, MeshStandardMaterial, Mesh, Group, Color } = THREE;
  const add = (geo, mat, x, y, z, parent) => {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const mat = (c, r = 0.35, mt = 0.05) => new MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const mint = 0x9fd6d8, coral = 0xffa07a, chrome = 0xbfc6cc, steel = 0x8a8f96, glass = 0xbfe3e8;

  scene.background = new Color(0xeff6ff);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b7a88, 0.7));
  const key = new THREE.DirectionalLight(0xfff2e0, 1.1);
  key.position.set(2, 4, 3); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);

  const cabinet = new Group(); cabinet.userData.isGround = true; scene.add(cabinet);
  add(new BoxGeometry(1.2, 0.18, 0.9), mat(mint, 0.4, 0.1), 0, 0.09, 0, cabinet);
  add(new BoxGeometry(0.9, 0.06, 0.7), mat(coral, 0.5, 0.2), 0, 0.15, 0, cabinet);
  add(new BoxGeometry(0.08, 0.05, 0.08), mat(coral, 0.5, 0.2), 0, 0.22, 0.35, cabinet);
  add(new BoxGeometry(0.05, 0.05, 0.05), mat(coral, 0.5, 0.2), 0, 0.22, -0.35, cabinet);
  add(new BoxGeometry(0.04, 0.04, 0.04), mat(coral, 0.5, 0.2), 0, 0.22, 0, cabinet);
  add(new BoxGeometry(0.06, 0.06, 0.06), mat(coral, 0.5, 0.2), 0, 0.22, 0, cabinet);

  const pillars = [];
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0.55 : -0.55, z = i < 2 ? 0.55 : -0.55;
    add(new BoxGeometry(0.05, 0.7, 0.05), mat(mint, 0.4, 0.1), x, 0.35, z, cabinet);
    pillars.push(x, z);
  }
  add(new BoxGeometry(1.1, 0.12, 1.1), mat(glass, 0.1, 0.9), 0, 0.86, 0, cabinet);
  add(new BoxGeometry(1.1, 0.02, 1.1), mat(glass, 0.1, 0.9), 0, 0.92, 0, cabinet);
  add(new BoxGeometry(1.1, 0.02, 1.1), mat(glass, 0.1, 0.9), 0, 0.94, 0, cabinet);
  add(new BoxGeometry(1.1, 0.02, 1.1), mat(glass, 0.1, 0.9), 0, 0.96, 0, cabinet);

  const pit = new Group(); cabinet.add(pit);
  add(new BoxGeometry(0.9, 0.06, 0.9), mat(steel, 0.3, 0.6), 0, 0.03, 0, pit);
  const caps = [];
  const cols = [mint, coral, 0xffd9a0, 0xbfe3e8, 0xd8e8ff, 0xffccaa, 0xffddff, 0xffccff];
  for (let i = 0; i < 14; i++) {
    const c = cols[i % cols.length];
    const g = new SphereGeometry(0.05, 16, 12);
    const m = new MeshStandardMaterial({ color: c, roughness: 0.15, metalness: 0.05 });
    const s = add(g, m, (i % 4 - 1) * 0.22, 0.06, (Math.floor(i / 4) - 1) * 0.22, pit);
    caps.push(s);
  }
  add(new BoxGeometry(0.05, 0.3, 0.05), mat(glass, 0.1, 0.9), 0.42, 0.18, 0.42, pit);

  const gantry = new Group(); cabinet.add(gantry);
  add(new BoxGeometry(0.06, 0.06, 0.9), mat(steel, 0.3, 0.6), 0, 0.93, 0, gantry);
  add(new BoxGeometry(0.9, 0.06, 0.06), mat(steel, 0.3, 0.6), 0, 0.93, 0, gantry);
  add(new BoxGeometry(0.06, 0.06, 0.9), mat(steel, 0.3, 0.6), 0, 0.93, 0, gantry);
  add(new BoxGeometry(0.9, 0.06, 0.06), mat(steel, 0.3, 0.6), 0, 0.93, 0, gantry);
  const cord = new Mesh(new CylinderGeometry(0.005, 0.005, 0.5, 8), mat(chrome, 0.25, 0.9));
  cord.position.set(0, 0.93, 0.45); cord.rotation.z = Math.PI / 2; gantry.add(cord);
  const claw = new Group(); claw.position.set(0, 0.93, 0.45); gantry.add(claw);
  add(new BoxGeometry(0.05, 0.05, 0.12), mat(chrome, 0.25, 0.9), 0, 0, 0, claw);
  for (let i = 0; i < 3; i++) {
    const a = i * 1.047, p = add(new BoxGeometry(0.03, 0.03, 0.03), mat(chrome, 0.25, 0.9), Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0, claw);
    p.rotation.z = a;
  }

  const marquee = new Group(); cabinet.add(marquee);
  add(new BoxGeometry(1.1, 0.16, 1.1), mat(mint, 0.4, 0.1), 0, 1.06, 0, marquee);
  const leds = [];
  for (let i = 0; i < 4; i++) {
    const l = new THREE.PointLight(0xffccaa, 1.2, 3); l.position.set(pillars[i % 2] * 0.45, 1.1, pillars[i < 2 ? 0 : 1] * 0.45);
    marquee.add(l); leds.push(l);
  }

  camera.position.set(1.6, 1.4, 1.8); camera.lookAt(0, 0.5, 0);
  controls.target.set(0, 0.5, 0); controls.update();

  ui.addSlider('Claw Position X', -0.9, 0.9, 0.15, 0.1, (v) => { gantry.position.x = v; });
  ui.addSlider('Claw Drop & Grab', 0, 100, 35, 5, (v) => {
    const t = 0.01 * v;
    claw.position.y = 0.93 - t;
    claw.children.forEach((p) => p.position.y = t);
  });
  ui.addToggle('Arcade Marquee Glow', true, (v) => { leds.forEach((l) => l.intensity = v ? 1.2 : 0); });
  return { update() {} };
}