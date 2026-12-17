export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  const add = (g, m, x, y, z, p) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; (p || scene).add(o); return o; };
  const M = (c, r = 0.6, mt = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt });
  const water = M(0x1a2a4a, 0.95, 0.2);
  const stone = M(0x9a9a96, 0.9, 0.05);
  const steel = M(0x2b3a4a, 0.35, 0.7);
  const asphalt = M(0x3a3a3a, 0.5, 0.0);
  const concrete = M(0x8a8a84, 0.85, 0.15);
  const red = M(0xc0392b, 0.4, 0.3);
  const white = M(0xf2f2f2, 0.5, 0.1);
  const beacon = new THREE.SphereGeometry(0.22, 12, 12);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 1.2 });

  scene.background = new THREE.Color(0x2a3a5a);
  scene.add(new THREE.HemisphereLight(0x88aaff, 0x222233, 1.1));
  const key = new THREE.DirectionalLight(0xbfd8ff, 1.6);
  key.position.set(14, 22, 10); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -20; key.shadow.camera.right = 20;
  key.shadow.camera.top = 20; key.shadow.camera.bottom = -20;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x6688aa, 0.6);
  fill.position.set(-14, 10, -10); scene.add(fill);

  // Grounded groups
  const ground = add(new THREE.BoxGeometry(60, 0.6, 60), water, 0, -0.3, 0);
  ground.userData.isGround = true;
  const piers = new THREE.Group(); scene.add(piers);
  const deckL = new THREE.Group(); deckL.position.set(-4.5, 0, 0); piers.add(deckL);
  const deckR = new THREE.Group(); deckR.position.set(4.5, 0, 0); piers.add(deckR);
  const cwL = new THREE.Group(); cwL.position.set(-4.5, 0, 0); piers.add(cwL);
  const cwR = new THREE.Group(); cwR.position.set(4.5, 0, 0); piers.add(cwR);
  const gearL = new THREE.Group(); gearL.position.set(-4.5, 0, 0); piers.add(gearL);
  const gearR = new THREE.Group(); gearR.position.set(4.5, 0, 0); piers.add(gearR);
  const barrierL = new THREE.Group(); barrierL.position.set(-4.5, 0, 0); piers.add(barrierL);
  const barrierR = new THREE.Group(); barrierR.position.set(4.5, 0, 0); piers.add(barrierR);

  // Piers
  add(new THREE.BoxGeometry(2.6, 8, 0.5), stone, 0, 4, 0, piers);
  add(new THREE.BoxGeometry(2.6, 8, 0.5), stone, 0, 4, 0, piers);
  add(new THREE.BoxGeometry(2.6, 0.5, 0.5), stone, 0, 0.25, 0, piers);
  add(new THREE.BoxGeometry(2.6, 0.5, 0.5), stone, 0, 7.75, 0, piers);

  // Deck leaves (nested in pier groups, pivoting about trunnion y=4)
  const leafGeo = new THREE.BoxGeometry(9.5, 0.35, 2.2);
  add(leafGeo, asphalt, 0, 4.15, 0, deckL);
  add(leafGeo, asphalt, 0, 4.15, 0, deckR);
  add(new THREE.BoxGeometry(9.5, 0.08, 0.3), steel, 0, 4.35, 0, deckL);
  add(new THREE.BoxGeometry(9.5, 0.08, 0.3), steel, 0, 4.35, 0, deckR);
  add(new THREE.BoxGeometry(0.3, 0.08, 2.2), steel, -4.5, 4.35, 0, deckL);
  add(new THREE.BoxGeometry(0.3, 0.08, 2.2), steel, 4.5, 4.35, 0, deckR);
  add(new THREE.BoxGeometry(0.3, 0.08, 2.2), steel, -4.5, 4.35, 0, deckR);
  add(new THREE.BoxGeometry(0.3, 0.08, 2.2), steel, 4.5, 4.35, 0, deckL);

  // Counterweights (nested in pier groups, pivoting about trunnion y=4)
  add(new THREE.BoxGeometry(2.2, 2.2, 1.4), concrete, 0, 1.1, 0, cwL);
  add(new THREE.BoxGeometry(2.2, 2.2, 1.4), concrete, 0, 1.1, 0, cwR);
  add(new THREE.BoxGeometry(2.2, 0.3, 1.4), steel, 0, 0.15, 0, cwL);
  add(new THREE.BoxGeometry(2.2, 0.3, 1.4), steel, 0, 0.15, 0, cwR);

  // Gear quadrants (nested in pier groups, pivoting about trunnion y=4)
  add(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 16), steel, 0, 0.1, 0, gearL);
  add(new THREE.CylinderGeometry(1.1, 1.1, 2.2, 16), steel, 0, 0.1, 0, gearR);
  add(new THREE.TorusGeometry(1.1, 0.06, 8, 32, Math.PI), steel, 0, 0.1, 0, gearL);
  add(new THREE.TorusGeometry(1.1, 0.06, 8, 32, Math.PI), steel, 0, 0.1, 0, gearR);

  // Traffic barriers (nested in pier groups, pivoting about trunnion y=4)
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierR);
  add(new THREE.BoxGeometry(0.5, 0.9, 2.2), steel, 0, 4.55, 0, barrierL);
  add(new