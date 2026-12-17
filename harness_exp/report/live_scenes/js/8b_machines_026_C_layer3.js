export function buildLayer3(THREE, scene, camera, renderer, controls, ui, registry) {
  const { deckLeaves, counterweights, gearQuadrants, trafficBarriers, beacons } = registry;
  const { mainStructure } = registry;

  // === Deck Lane Markings ===
  const laneMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 });
  const laneGeo = new THREE.BoxGeometry(18, 0.1, 2);
  const leftLane = new THREE.Mesh(laneGeo, laneMat);
  leftLane.position.set(-10, 0, 0);
  leftLane.rotation.y = -Math.PI / 2;
  const rightLane = leftLane.clone();
  rightLane.position.set(10, 0, 0);
  rightLane.rotation.y = Math.PI / 2;

  // === Gear Tooth Detail ===
  const gearToothGeo = new THREE.CylinderGeometry(0.2, 0.2, 1, 8);
  const gearToothMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, metalness: 0.3 });
  const leftTooth = new THREE.Mesh(gearToothGeo, gearToothMat);
  leftTooth.position.set(-10, 0, 0);
  leftTooth.rotation.y = -Math.PI / 2;
  const rightTooth = leftTooth.clone();
  rightTooth.position.set(10, 0, 0);
  rightTooth.rotation.y = Math.PI / 2;

  // === Traffic Barrier Rails ===
  const railGeo = new THREE.BoxGeometry(0.2, 0.8, 10);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.7 });
  const leftRail = new THREE.Mesh(railGeo, railMat);
  leftRail.position.set(-10, 0, 0);
  leftRail.rotation.y = -Math.PI / 2;
  const rightRail = leftRail.clone();
  rightRail.position.set(10, 0, 0);
  rightRail.rotation.y = Math.PI / 2;

  // === Beacon Glow ===
  const beaconLight = new THREE.PointLight(0xff0000, 2, 10);
  beaconLight.position.set(0, 0, 0);
  beaconLight.decay = 2;
  scene.add(beaconLight);

  // === UI Controls ===
  ui.addSlider('Span Lift Angle', 0, 72, 24, 3, (angle) => {
    const rad = angle * Math.PI / 180;
    deckLeaves.rotation.y = -rad; // left leaf
    deckLeaves.children[1].rotation.y = rad; // right leaf
    counterweights.rotation.y = rad; // counterweights swing down
    trafficBarriers.rotation.y = rad; // barriers close
    gearQuadrants.rotation.y = rad; // gears rotate
    camera.position.set(0, 20 + Math.sin(rad) * 5, 30 + Math.cos(rad) * 5);
    controls.target.set(0, 0, 0);
  });

  ui.addToggle('Channel Night Beacons', true, (on) => {
    const lights = scene.children.filter(c => c instanceof THREE.PointLight);
    lights.forEach(l => l.visible = on);
  });

  ui.addButton('Close / Open Span', () => {
    const angle = 0; // close
    deckLeaves.rotation.y = -angle;
    deckLeaves.children[1].rotation.y = angle;
    counterweights.rotation.y = angle;
    trafficBarriers.rotation.y = angle;
    gearQuadrants.rotation.y = angle;
    camera.position.set(0, 20, 30);
    controls.target.set(0, 0, 0);
  });

  // === Assembly ===
  const deckDetailGroup = new THREE.Group();
  deckDetailGroup.add(leftLane);
  deckDetailGroup.add(rightLane);
  deckDetailGroup.position.y = 0;
  deckLeaves.add(deckDetailGroup);

  const gearDetailGroup = new THREE.Group();
  gearDetailGroup.add(leftTooth);
  gearDetailGroup.add(rightTooth);
  gearDetailGroup.position.y = 0;
  gearQuadrants.add(gearDetailGroup);

  const barrierDetailGroup = new THREE.Group();
  barrierDetailGroup.add(leftRail);
  barrierDetailGroup.add(rightRail);
  barrierDetailGroup.position.y = 0;
  trafficBarriers.add(barrierDetailGroup);

  // === Camera Framing ===
  camera.position.set(0, 25, 35);
  controls.target.set(0, 0, 0);

  // === Register ===
  registry.deckLanes = deckDetailGroup;
  registry.gearTeeth = gearDetailGroup;
  registry.barrierRails = barrierDetailGroup;
  registry.beaconLight = beaconLight;

  return { update: (dt, elapsed) => {} };
}