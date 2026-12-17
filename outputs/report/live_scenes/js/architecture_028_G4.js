export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.9, mt = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const concrete = M(0x9a9a96, 0.95), steel = M(0x3a4a5a, 0.7, 0.8), asphalt = M(0x2b2b2b, 0.95, 0.05);
  const yellow = M(0xffd700, 0.6, 0.1), glass = M(0x88ccff, 0.15, 0.1);

  scene.background = new THREE.Color(0x9fc4e8);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x556644, 0.7));
  const sun = new THREE.DirectionalLight(0xfff2d8, 1.6);
  sun.position.set(16, 22, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); scene.add(sun);

  // Tarmac apron grounded at y=0
  const apron = new THREE.Group(); apron.userData.isGround = true; scene.add(apron);
  add(new THREE.BoxGeometry(40, 0.5, 30), asphalt, 0, 0.25, 0, apron);
  add(new THREE.BoxGeometry(36, 0.15, 26), yellow, 0, 0.7, 0, apron);
  add(new THREE.BoxGeometry(36, 0.15, 26), yellow, 0, 1.15, 0, apron);

  // Hangar parabolic thin-shell barrel vault (grounded)
  const hangar = new THREE.Group(); hangar.userData.isGround = true; scene.add(hangar);
  const shell = add(new THREE.CylinderGeometry(14, 14, 16, 24, 1, true), concrete, 0, 8, 0, hangar);
  shell.rotation.y = Math.PI / 2; shell.rotation.x = 0.35;
  const ribMat = M(0x8a8a8a, 0.9, 0.3);
  for (let i = 0; i < 7; i++) {
    const z = -9 + i * 3.43;
    const rib = add(new THREE.CylinderGeometry(0.5, 0.5, 16, 8), ribMat, 0, 8, z, hangar);
    rib.rotation.y = Math.PI / 2; rib.rotation.z = 0.35;
  }
  // Front track + four sliding steel blast doors
  const track = add(new THREE.BoxGeometry(14, 0.3, 1.2), steel, 0, 0.15, 9, hangar);
  const doors = new THREE.Group(); hangar.add(doors);
  const doorMat = M(0x9aa0a6, 0.7, 0.9);
  for (let i = 0; i < 4; i++) {
    const d = -5.5 + i * 2.2;
    add(new THREE.BoxGeometry(2.6, 10, 0.25), doorMat, d, 8, 9, doors);
  }

  // Operations annex abutting right flank (grounded)
  const annex = new THREE.Group(); annex.userData.isGround = true; scene.add(annex);
  add(new THREE.BoxGeometry(6, 6, 10), concrete, 14, 3, 0, annex);
  add(new THREE.BoxGeometry(6, 3, 10), glass, 14, 6, 0, annex);
  add(new THREE.BoxGeometry(6, 3, 10), glass, 14, 9, 0, annex);
  add(new THREE.BoxGeometry(6, 3, 10), glass, 14, 12, 0, annex);
  add(new THREE.BoxGeometry(6, 3, 10), glass, 14, 15, 0, annex);

  // Twin beacon masts on annex roof
  const beaconMat = M(0x2a2a2a, 0.9, 0.3);
  for (let i = 0; i < 2; i++) {
    const x = 14 + (i ? 2 : -2);
    add(new THREE.CylinderGeometry(0.35, 0.35, 12, 8), beaconMat, x, 16, 0, annex);
    const red = add(new THREE.SphereGeometry(0.5, 12, 12), M(0xff2222, 0.3, 0.1), x, 18.5, 0, annex);
    red.castShadow = false;
  }

  // Aircraft inside hangar bay
  const plane = new THREE.Group(); hangar.add(plane);
  add(new THREE.BoxGeometry(3.2, 1.4, 1.6), M(0x2a2a2a, 0.7, 0.9), 0, 1.7, 9, plane);
  add(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 8), M(0x2a2a2a, 0.7, 0.9), 0, 1.2, 9, plane);
  add(new THREE.SphereGeometry(0.35, 10, 10), M(0x2a2a2a, 0.7, 0.9), 1.6, 1.4, 9, plane);
  add(new THREE.SphereGeometry(0.35, 10, 10), M(0x2a2a2a, 0.7, 0.9), -1.6, 1.4, 9, plane);

  // Bay lights
  const bayLights = [];
  for (let i = 0; i < 6; i++) {
    const l = new THREE.PointLight(0xffffff, i < 3 ? 0.6 : 1.2, 14);
    l.position.set(-6 + i * 2, 10, 9); scene.add(l); bayLights.push(l);
  }

  camera.position.set(32, 20, 36); camera.lookAt(0, 8, 0);
  controls.target.set(0, 8, 0); controls.update();

  ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, v => {
    const t = v / 100;
    doors.position.z = 9 - t * 1.6;
  });
  ui.addToggle('Interior Bay Lights', true, v => {
    bayLights.forEach(l => l.intensity = v ? (l.parent === scene ? 1.2 : 0.6) : 0);
  });
  ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, v => {
    plane.position.x = v;
  });
  ui.addButton('Reset View', () => { camera.position.set(32, 20, 36); controls.target.set(0, 8, 0); controls.update(); });
  return { update() {} };
}