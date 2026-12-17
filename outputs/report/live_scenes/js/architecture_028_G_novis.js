export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.7, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const concrete = M(0x9a9a96, 0.95), steel = M(0x8a8f95, 0.5, 0.8), asphalt = M(0x2b2b2b, 0.9, 0.05);
  const yellow = new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.9 });

  scene.background = new THREE.Color(0x9fc4e0);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x6b5a44, 0.7));
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  sun.position.set(16, 22, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); scene.add(sun);

  // Tarmac apron + yellow centerline + stripes
  const tarmac = new THREE.Group(); tarmac.userData.isGround = true; scene.add(tarmac);
  add(new THREE.BoxGeometry(40, 0.4, 30), asphalt, 0, 0.2, 0, tarmac);
  add(new THREE.BoxGeometry(40, 0.06, 0.4), yellow, 0, 0.43, 14.5, tarmac);
  add(new THREE.BoxGeometry(40, 0.06, 0.4), yellow, 0, 0.43, -14.5, tarmac);
  for (let i = -5; i <= 5; i++) add(new THREE.BoxGeometry(0.5, 0.06, 30), yellow, 0, 0.43, i * 3.5, tarmac);

  // Hangar vault group (grounded)
  const hangar = new THREE.Group(); hangar.userData.isGround = true; scene.add(hangar);
  const span = 22, rise = 10, r = span / 2;
  add(new THREE.CylinderGeometry(span, span, rise, 24, 1, true), concrete, 0, rise / 2, 0, hangar);
  add(new THREE.CylinderGeometry(span, span, 0.5, 24, 1, true), concrete, 0, rise + 0.25, 0, hangar);
  for (let i = 0; i < 7; i++) {
    const a = i / 6 * Math.PI;
    const rib = add(new THREE.BoxGeometry(span * 0.55, rise * 1.1, 0.5), steel, Math.cos(a) * span / 2, rise / 2, Math.sin(a) * span / 2, hangar);
    rib.rotation.z = -Math.cos(a) * 0.05; rib.rotation.x = Math.sin(a) * 0.05;
  }

  // Sliding hangar doors (nested in hangar group)
  const doors = new THREE.Group(); hangar.add(doors);
  const doorW = 9, doorH = 8, doorZ = 1.2;
  const leaves = [];
  for (let i = 0; i < 4; i++) {
    const leaf = add(new THREE.BoxGeometry(doorW, doorH, doorZ), steel, 0, doorH / 2, i * (doorZ + 0.6), doors);
    leaf.userData.leaf = true; leaves.push(leaf);
  }
  const track = add(new THREE.BoxGeometry(span, 0.3, 0.3), steel, 0, 0.15, 0, hangar);

  // Operations annex (grounded, flush right flank)
  const annex = new THREE.Group(); annex.userData.isGround = true; scene.add(annex);
  add(new THREE.BoxGeometry(6, 6, 4), concrete, span / 2 + 3, 3, 0, annex);
  add(new THREE.BoxGeometry(6, 3, 4), steel, span / 2 + 3, 4.5, 0, annex);
  add(new THREE.BoxGeometry(6, 0.5, 4), steel, span / 2 + 3, 6.2, 0, annex);
  add(new THREE.BoxGeometry(6, 0.5, 4), steel, span / 2 + 3, 6.7, 0, annex);

  // Twin beacon masts
  const beacons = new THREE.Group(); scene.add(beacons);
  const mast = (x, z) => {
    const m = new THREE.Group(); m.position.set(x, 0, z); beacons.add(m);
    add(new THREE.CylinderGeometry(0.35, 0.5, 6, 8), steel, 0, 3, 0, m);
    add(new THREE.SphereGeometry(0.35), steel, 0, 6.2, 0, m);
    const red = new THREE.PointLight(0xff2222, 1.2, 30); red.position.set(0, 6.2, 0); m.add(red);
    return m;
  };
  mast(span / 2 + 3, 0); mast(span / 2 + 3, 4);

  // Aircraft inside hangar bay
  const plane = new THREE.Group(); hangar.add(plane);
  add(new THREE.BoxGeometry(4, 2, 2), steel, 0, 1, 0, plane);
  add(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 12), steel, 0, 2.6, 0, plane);
  add(new THREE.SphereGeometry(0.5), steel, 1.2, 3.2, 0, plane);
  add(new THREE.SphereGeometry(0.5), steel, -1.2, 3.2, 0, plane);

  // Bay lights (inside hangar)
  const bayLights = new THREE.Group(); hangar.add(bayLights);
  for (let i = 0; i < 6; i++) {
    const l = new THREE.PointLight(0xbfe0ff, 1.4, 12); l.position.set(0, 5 + i * 1.5, 0); bayLights.add(l);
  }

  camera.position.set(32, 20, 34); camera.lookAt(0, 6, 0);
  controls.target.set(0, 6, 0); controls.update();

  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, v => {
    const t = v / 100 * 2.2;
    leaves.forEach((l, i) => { l.position.x = Math.cos(i * Math.PI / 2) * t; l.position.z = Math.sin(i * Math.PI / 2) * t; });
  });
  ui.addToggle('Interior Bay Lights', true, v => { bayLights.visible = v; });
  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, v => { plane.position.x = v; });

  return { update() {} };
}