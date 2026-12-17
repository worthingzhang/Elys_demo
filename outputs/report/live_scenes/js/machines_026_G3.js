export function buildScene(THREE, scene, camera, renderer, controls, ui) {
  // Initialize THREE objects
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x112244, metalness: 0.1, roughness: 0.8 });
  const light = new THREE.HemisphereLight(0x444466, 0x222244, 1.5);
  scene.add(light);
  const dirLight = new THREE.DirectionalLight(0x888888, 1.2);
  dirLight.position.set(10, 10, 10);
  dirLight.castShadow.mapSize.set(1024, 1024);
  scene.add(dirLight);
  scene.background = new THREE.Color(0x444466);

  // Ground
  const ground = new THREE.Mesh(geo, waterMat);
  ground.position.y = 0;
  ground.userData.isGround = true;
  scene.add(ground);

  // Piers
  const pierGeo = new THREE.BoxGeometry(2, 8, 0.5);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const pierL = new THREE.Mesh(pierGeo, pierMat);
  pierL.position.set(-5, 0, 0);
  const pierR = pierL.clone();
  pierR.position.set(5, 0, 0);
  [pierL, pierR].forEach(p => scene.add(p));

  // Deck Leaves
  const leafGeo = new THREE.BoxGeometry(10, 0.5, 2);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x5555aa });
  const leafL = new THREE.Mesh(leafGeo, leafMat);
  leafL.position.set(-5, 0, 0);
  const leafR = leafL.clone();
  leafR.position.set(5, 0, 0);
  [leafL, leafR].forEach(l => {
    l.userData.floating = true;
    l.rotation.x = -Math.PI / 2;
  });

  // Counterweights
  const cwGeo = new THREE.BoxGeometry(2, 2, 2);
  const cwMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
  const cwL = new THREE.Mesh(cwGeo, cwMat);
  cwL.position.set(-5, 0, 0);
  const cwR = cwL.clone();
  cwR.position.set(5, 0, 0);
  [cwL, cwR].forEach(c => {
    c.userData.floating = true;
    c.rotation.x = Math.PI / 2;
  });

  // Gear Quadrants
  const gearGeo = new THREE.CylinderGeometry(1, 1, 2, 16);
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const gearL = new THREE.Mesh(gearGeo, gearMat);
  gearL.position.set(-5, 0, 0);
  const gearR = gearL.clone();
  gearR.position.set(5, 0, 0);
  [gearL, gearR].forEach(g => {
    g.userData.floating = true;
    g.rotation.x = -Math.PI / 2;
  });

  // Traffic Barriers
  const barrierGeo = new THREE.BoxGeometry(2, 0.5, 1);
  const barrierMat = new THREE.MeshStandardMaterial({ color: 0x880000 });
  const barrierL = new THREE.Mesh(barrierGeo, barrierMat);
  barrierL.position.set(-5, 0, 0);
  const barrierR = barrierL.clone();
  barrierR.position.set(5, 0, 0);
  [barrierL, barrierR].forEach(b => {
    b.userData.floating = true;
    b.rotation.x = -Math.PI / 2;
  });

  // Beacons
  const beaconGeo = new THREE.SphereGeometry(0.2, 8, 8);
  const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const beaconL = new THREE.Mesh(beaconGeo, beaconMat);
  beaconL.position.set(-5, 0, 0);
  const beaconR = beaconL.clone();
  beaconR.position.set(5, 0, 0);
  [beaconL, beaconR].forEach(b => {
    b.userData.floating = true;
    b.rotation.x = -Math.PI / 2;
  });

  // Add to scene
  const deck = new THREE.Group();
  deck.add(leafL);
  deck.add(leafR);
  deck.userData.floating = true;
  scene.add(deck);

  const counterweight = new THREE.Group();
  counterweight.add(cwL);
  counterweight.add(cwR);
  counterweight.userData.floating = true;
  scene.add(counterweight);

  const gear = new THREE.Group();
  gear.add(gearL);
  gear.add(gearR);
  gear.userData.floating = true;
  scene.add(gear);

  const barrier = new THREE.Group();
  barrier.add(barrierL);
  barrier.add(barrierR);
  barrier.userData.floating = true;
  scene.add(barrier);

  const beacon = new THREE.Group();
  beacon.add(beaconL);
  beacon.add(beaconR);
  beacon.userData.floating = true;
  scene.add(beacon);

  // UI
  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, (val) => {
    const rad = (val * Math.PI) / 180;
    leafL.rotation.x = -rad;
    leafR.rotation.x = rad;
    cwL.rotation.x = rad;
    cwR.rotation.x = -rad;
    gearL.rotation.x = -rad;
    gearR.rotation.x = rad;
    barrierL.rotation.x = -rad;
    barrierR.rotation.x = rad;
    beaconL.rotation.x = -rad;
    beaconR.rotation.x = rad;
  });

  ui.addToggle('Channel Night Beacons', true, (val) => {
    const lights = scene.children.filter(c => c.userData.isGround);
    lights.forEach(l => l.material.color.set(val ? 0xff0000 : 0x444444));
  });

  ui.addButton('Close / Open Span', () => {
    const angle = 0;
    leafL.rotation.x = -angle;
    leafR.rotation.x = angle;
    cwL.rotation.x = angle;
    cwR.rotation.x = -angle;
    gearL.rotation.x = -angle;
    gearR.rotation.x = angle;
    barrierL.rotation.x = -angle;
    barrierR.rotation.x = angle;
    beaconL.rotation.x = -angle;
    beaconR.rotation.x = angle;
  });

  // Initial setup
  leafL.rotation.x = -Math.PI / 2;
  leafR.rotation.x = Math.PI / 2;
  cwL.rotation.x = Math.PI / 2;
  cwR.rotation.x = -Math.PI / 2;
  gearL.rotation.x = -Math.PI / 2;
  gearR.rotation.x = Math.PI / 2;
  barrierL.rotation.x = -Math.PI / 2;
  barrierR.rotation.x = Math.PI / 2;
  beaconL.rotation.x = -Math.PI / 2;
  beaconR.rotation.x = Math.PI / 2;
}