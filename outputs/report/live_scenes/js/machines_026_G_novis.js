export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.6, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  scene.background = new THREE.Color(0x2a3a5a);
  scene.add(new THREE.HemisphereLight(0x88aaff, 0x222233, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(14, 20, 12); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -20; key.shadow.camera.right = 20;
  key.shadow.camera.top = 20; key.shadow.camera.bottom = -20;
  scene.add(key);
  const water = add(new THREE.PlaneGeometry(60, 60), M(0x1a3a5a, 0.15, 0.9), 0, -0.05, 0);
  water.rotation.x = -Math.PI / 2; water.userData.isGround = true;

  // Twin piers + abutments grounded at y=0
  const pierMat = M(0x9a9a9a, 0.9, 0.05);
  const ashlar = M(0xbfbfbf, 0.95, 0.02);
  const stone = new THREE.Group(); scene.add(stone);
  [-5, 5].forEach(x => {
    add(new THREE.BoxGeometry(2.4, 8, 1.6), ashlar, x, 4, 0, stone);
    add(new THREE.BoxGeometry(2.6, 0.5, 1.8), pierMat, x, 0.25, 0, stone);
    add(new THREE.BoxGeometry(2.6, 0.5, 1.8), pierMat, x, 7.75, 0, stone);
  });
  const abut = new THREE.Group(); scene.add(abut);
  [-5, 5].forEach(x => add(new THREE.BoxGeometry(2.6, 0.5, 1.8), pierMat, x, 0.25, 0, abut));

  // Deck leaves pivoting on trunnions at x=±5
  const leafMat = M(0x2b3a4a, 0.5, 0.7);
  const deck = new THREE.Group(); scene.add(deck);
  [-5, 5].forEach(x => {
    const g = new THREE.Group(); g.position.set(x, 0, 0); deck.add(g);
    add(new THREE.BoxGeometry(10, 0.35, 2.2), leafMat, 0, 0.175, 0, g);
    add(new THREE.BoxGeometry(9.2, 0.12, 1.6), M(0x3a3a3a, 0.6, 0.5), 0, 0.52, 0, g);
    add(new THREE.BoxGeometry(0.12, 0.9, 1.6), M(0x1a1a1a, 0.7, 0.5), -4.6, 0.45, 0, g);
    add(new THREE.BoxGeometry(0.12, 0.9, 1.6), M(0x1a1a1a, 0.7, 0.5), 4.6, 0.45, 0, g);
    add(new THREE.BoxGeometry(0.12, 0.9, 1.6), M(0x1a1a1a, 0.7, 0.5), -4.6, 0.45, 0, g);
    add(new THREE.BoxGeometry(0.12, 0.9, 1.6), M(0x1a1a1a, 0.7, 0.5), 4.6, 0.45, 0, g);
  });

  // Counterweights + cranks behind piers
  const cwMat = M(0x4a4a4a, 0.9, 0.05);
  const cw = new THREE.Group(); scene.add(cw);
  [-5, 5].forEach(x => {
    add(new THREE.BoxGeometry(2.2, 2.2, 2.2), cwMat, x, 3.5, 0, cw);
    add(new THREE.BoxGeometry(2.4, 0.3, 2.4), M(0x3a3a3a, 0.6, 0.5), x, 0.15, 0, cw);
    add(new THREE.BoxGeometry(2.4, 0.3, 2.4), M(0x3a3a3a, 0.6, 0.5), x, 6.7, 0, cw);
  });

  // Traffic barriers on approach decks
  const barrierMat = M(0x8a1a1a, 0.5, 0.7);
  const barrier = new THREE.Group(); scene.add(barrier);
  [-5, 5].forEach(x => {
    add(new THREE.BoxGeometry(2.2, 0.35, 1.6), barrierMat, x, 0.175, 0, barrier);
    add(new THREE.BoxGeometry(2.2, 0.06, 1.6), M(0x1a1a1a, 0.7, 0.5), x, 0.52, 0, barrier);
  });

  // Beacons
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 1.2 });
  const beacon = new THREE.Group(); scene.add(beacon);
  [-5, 5].forEach(x => {
    add(new THREE.SphereGeometry(0.22, 10, 10), beaconMat, x, 0.9, 0, beacon);
    add(new THREE.SphereGeometry(0.06, 6, 6), M(0x222222), x, 0.9, 0, beacon);
  });

  // Night beacons
  const navMat = M(0xff2222, 0.5, 0.7);
  const nav = new THREE.Group(); scene.add(nav);
  [-5, 5].forEach(x => {
    add(new THREE.SphereGeometry(0.14, 8, 8), navMat, x, 8.2, 0, nav);
    add(new THREE.SphereGeometry(0.14, 8, 8), M(0x22ff22), x, 8.2, 0, nav);
  });

  // UI
  let open = false;
  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, v => {
    const a = v * Math.PI / 180;
    deck.rotation.y = a;
    cw.rotation.y = -a;
    barrier.rotation.y = a;
    beacon.rotation.y = a;
    nav.rotation.y = a;
  });
  ui.addToggle('Channel Night Beacons', true, v => {
    beacon.visible = v;
    nav.visible = v;
  });
  ui.addButton('Close / Open Span', () => {
    open = !open;
    deck.rotation.y = open ? Math.PI / 2 : 0;
    cw.rotation.y = open ? -Math.PI / 2 : 0;
    barrier.rotation.y = open ? Math.PI / 2 : 0;
    beacon.rotation.y = open ? Math.PI / 2 : 0;
    nav.rotation.y = open ? Math.PI / 2 : 0;
  });

  camera.position.set(22, 14, 24); camera.lookAt(0, 4, 0);
  controls.target.set(0, 4, 0); controls.update();
}